#!/usr/bin/env node
// Fetches Toronto venues that are likely to have live music from OpenStreetMap
// (the free Overpass API) and saves them to Firestore:
//   venues/{id}          one document per venue (OSM fields are refreshed, app fields are left alone)
//   venue_index/toronto  a compact list the map loads in a single read
//
// Usage:
//   npm run sync:venues:dry     fetch + report only, writes nothing to Firestore
//   npm run sync:venues:local   write to the local Firestore emulator (start it with `npm run dev:local`)
//   npm run sync:venues         write to the real Firebase project; needs GOOGLE_APPLICATION_CREDENTIALS
//                               pointing at a service-account key file
// Extra flags: --force (skip the "venue count dropped" safety check), --out <file> (dry-run output path)

import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  OVERPASS_URL,
  buildOverpassQuery,
  normalizeOverpass,
  planSync,
  buildIndex,
  summarize,
  isCurated,
} from './lib/osmVenues.mjs'
import { TORONTO_VENUES } from '../src/data/mockData.js'

const args = process.argv.slice(2)
const DRY_RUN = args.includes('--dry-run')
const EMULATOR = args.includes('--emulator')
const FORCE = args.includes('--force')
const outIndex = args.indexOf('--out')
const OUT_FILE = outIndex >= 0 ? args[outIndex + 1] : join(tmpdir(), 'bard-finder-venues-osm.json')

const EMULATOR_HOST = '127.0.0.1:8085'
const EMULATOR_PROJECT = 'demo-bardfinder'
const INDEX_DOC = ['venue_index', 'toronto']
// Refuse to write if OSM suddenly returns far fewer venues than last time (likely a partial response).
const MAX_DROP = 0.3

async function fetchOverpass() {
  const body = new URLSearchParams({ data: buildOverpassQuery() })
  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`Fetching venues from OpenStreetMap (attempt ${attempt})…`)
    try {
      const res = await fetch(OVERPASS_URL, {
        method: 'POST',
        body,
        headers: { 'User-Agent': 'bard-finder-venue-sync/1.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(240_000),
      })
      if (res.ok) {
        const json = await res.json()
        if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(`Overpass: ${json.remark}`)
        return json
      }
      if (![429, 502, 503, 504].includes(res.status)) throw new Error(`Overpass returned HTTP ${res.status}`)
      console.warn(`Overpass is busy (HTTP ${res.status}).`)
    } catch (err) {
      if (attempt === 3) throw err
      console.warn(`Overpass request failed: ${err.message}`)
    }
    await new Promise((r) => setTimeout(r, 30_000 * attempt))
  }
  throw new Error('Overpass did not answer after 3 attempts')
}

function printReport(stats, plan) {
  console.log(`\nOpenStreetMap venues: ${stats.total}`)
  console.log(`  with opening hours: ${stats.withHours} (${Math.round((stats.withHours / (stats.total || 1)) * 100)}%)`)
  for (const [type, count] of Object.entries(stats.byType).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${type.padEnd(14)} ${count}`)
  }
  console.log(`\nHand-picked venues matched to OSM: ${plan.matchedCurated.length}`)
  for (const m of plan.matchedCurated) console.log(`  ${m.id.padEnd(4)} ${m.name}  ↔  ${m.osmName}`)
  console.log(`Hand-picked venues not found in OSM (kept as they are): ${plan.unmatchedCurated.length}`)
  for (const m of plan.unmatchedCurated) console.log(`  ${m.id.padEnd(4)} ${m.name}`)
  console.log(`\nNew venues: ${plan.added.length}`)
  console.log(`Venues no longer in OSM (will be hidden): ${plan.deactivate.length}`)
}

function curatedSeedDocs() {
  return TORONTO_VENUES.map((v) => ({ ...v, source: 'seed', approved: true }))
}

async function openFirestore() {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app')
  const { getFirestore } = await import('firebase-admin/firestore')
  if (EMULATOR) {
    process.env.FIRESTORE_EMULATOR_HOST = EMULATOR_HOST
    initializeApp({ projectId: EMULATOR_PROJECT })
    console.log(`Writing to the local Firestore emulator (${EMULATOR_HOST}, project ${EMULATOR_PROJECT}).`)
  } else {
    const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS
    if (!keyFile) {
      throw new Error(
        'GOOGLE_APPLICATION_CREDENTIALS is not set. Point it at a Firebase service-account key file, ' +
          'or use --dry-run / --emulator.'
      )
    }
    const projectId = JSON.parse(readFileSync(keyFile, 'utf8')).project_id
    initializeApp({ credential: applicationDefault(), projectId })
    console.log(`Writing to the REAL Firebase project "${projectId}".`)
  }
  return getFirestore()
}

async function main() {
  const osmVenues = normalizeOverpass(await fetchOverpass())
  const stats = summarize(osmVenues)
  if (stats.total === 0) throw new Error('OpenStreetMap returned no venues; nothing was written.')

  if (DRY_RUN) {
    const plan = planSync(osmVenues, curatedSeedDocs())
    printReport(stats, plan)
    writeFileSync(OUT_FILE, JSON.stringify(osmVenues, null, 2))
    console.log(`\nDry run: nothing written to Firestore. Normalized venues saved to ${OUT_FILE}`)
    return
  }

  const db = await openFirestore()
  const { FieldValue } = await import('firebase-admin/firestore')

  const indexRef = db.doc(INDEX_DOC.join('/'))
  const previous = (await indexRef.get()).data()
  if (previous?.osm_count && stats.total < previous.osm_count * (1 - MAX_DROP) && !FORCE) {
    throw new Error(
      `OSM returned ${stats.total} venues, down from ${previous.osm_count} last time. ` +
        'That looks like a partial response, so nothing was written. Re-run later, or use --force if the drop is real.'
    )
  }

  const snapshot = await db.collection('venues').get()
  const existing = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))

  // Make sure the hand-picked venues exist so their ids (v1…v33), QR codes and deals keep working.
  const existingIds = new Set(existing.map((d) => d.id))
  const missingSeeds = curatedSeedDocs().filter((v) => !existingIds.has(v.id))
  existing.push(...missingSeeds)

  const plan = planSync(osmVenues, existing)
  printReport(stats, plan)

  const newWriter = () => {
    const w = db.bulkWriter()
    w.onWriteError((err) => {
      console.error(`  write failed for ${err.documentRef.path}: ${err.message}`)
      return err.failedAttempts < 3
    })
    return w
  }
  const now = FieldValue.serverTimestamp()

  // Create missing hand-picked venues first and wait: BulkWriter doesn't keep writes to the same
  // document in order, so a create sent alongside the OSM update could land last and wipe it.
  if (missingSeeds.length) {
    const seedWriter = newWriter()
    for (const { id, ...seed } of missingSeeds) {
      seedWriter.set(db.doc(`venues/${id}`), { ...seed, created_at: now, updated_at: now })
    }
    await seedWriter.close()
  }

  const writer = newWriter()
  for (const { id, data } of plan.writes) {
    writer.set(db.doc(`venues/${id}`), { ...data, last_synced_at: now, updated_at: now }, { merge: true })
  }
  for (const id of plan.deactivate) {
    writer.set(db.doc(`venues/${id}`), { active: false, missing_since: now, updated_at: now }, { merge: true })
  }
  await writer.close()

  // Rebuild the index from what is now in Firestore, so owner edits and app fields are included.
  const after = (await db.collection('venues').get()).docs.map((d) => ({ id: d.id, ...d.data() }))
  const venues = buildIndex(after)
  await indexRef.set({
    venues,
    count: venues.length,
    osm_count: stats.total,
    curated_count: after.filter(isCurated).length,
    attribution: '© OpenStreetMap contributors',
    generated_at: FieldValue.serverTimestamp(),
  })

  const indexKb = Math.round(Buffer.byteLength(JSON.stringify(venues)) / 1024)
  console.log(`\nDone: ${plan.writes.length} venues saved, ${plan.deactivate.length} hidden, ${missingSeeds.length} hand-picked venues seeded.`)
  console.log(`Map index: ${venues.length} venues, about ${indexKb} KB.`)
}

main().catch((err) => {
  console.error(`\nVenue sync failed: ${err.message}`)
  process.exit(1)
})
