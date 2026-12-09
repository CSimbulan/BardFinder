// Resets the 33 hand-picked Toronto venues (v1…v33) in Firestore to the values in mockData.
// Normally not needed: `npm run sync:venues` (scripts/sync-venues.mjs) creates them if missing and
// fills in the rest of Toronto from OpenStreetMap. Used by the "Seed" tab on /admin.

import { db } from './firebase'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { TORONTO_VENUES } from '../data/mockData'

export async function seedVenuesToFirebase(onProgress) {
  const results = { success: 0, failed: 0, errors: [] }

  for (let i = 0; i < TORONTO_VENUES.length; i++) {
    const venue = TORONTO_VENUES[i]
    try {
      await setDoc(doc(db, 'venues', venue.id), {
        ...venue,
        approved: true, // pre-approved since we verified them
        source: 'seed',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      })
      results.success++
      onProgress?.(`✅ ${venue.name} (${i + 1}/${TORONTO_VENUES.length})`)
    } catch (e) {
      results.failed++
      results.errors.push(`❌ ${venue.name}: ${e.message}`)
      onProgress?.(`❌ Failed: ${venue.name}`)
    }
    // Small delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 100))
  }

  return results
}
