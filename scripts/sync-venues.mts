// Fetches Toronto venues that are likely to have live music from OpenStreetMap (the free
// Overpass API) and saves them to the database that DATABASE_URL points at (from the
// environment, else .env.local; with --staging, .env.staging). Runs weekly on GitHub Actions (.github/workflows/sync-venues.yml).
//
//   npm run sync:venues                 fetch and save
//   npm run sync:venues -- --dry-run    fetch and report only; writes nothing to the database
//
// Extra flags:
//   --out <file>    also save the fetched venues to a file (how prisma/seed/osm-venues-toronto.json,
//                   the copy dev:local loads, is refreshed: --dry-run --out prisma/seed/osm-venues-toronto.json)
//   --from <file>   use a saved file instead of fetching
//   --force         save even if OSM returned far fewer venues than last time
//   --staging       write to the staging database (DATABASE_URL from .env.staging only)
import { readFileSync, writeFileSync } from "node:fs";
import { loadDatabaseEnv } from "./lib/database-env.mts";
import {
  OVERPASS_URL,
  buildOverpassQuery,
  normalizeOverpass,
  summarize,
  type OsmVenue,
} from "../src/server/venues/osm.ts";
import { SyncRefused, syncVenues, type SavedVenues } from "../src/server/venues/sync.ts";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const DRY_RUN = flag("--dry-run");
const FORCE = flag("--force");
const OUT = option("--out");
const FROM = option("--from");
const STAGING = flag("--staging");

async function fetchOverpass(): Promise<{ elements?: [] }> {
  const body = new URLSearchParams({ data: buildOverpassQuery() });
  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`Fetching venues from OpenStreetMap (attempt ${attempt})…`);
    try {
      const res = await fetch(OVERPASS_URL, {
        method: "POST",
        body,
        headers: { "User-Agent": "bard-finder-venue-sync/2.0", Accept: "application/json" },
        signal: AbortSignal.timeout(240_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { elements?: []; remark?: string };
        if (json.remark && /error|timed out/i.test(json.remark)) {
          throw new Error(`Overpass: ${json.remark}`);
        }
        return json;
      }
      if (![429, 502, 503, 504].includes(res.status)) {
        throw new Error(`Overpass returned HTTP ${res.status}`);
      }
      console.warn(`Overpass is busy (HTTP ${res.status}).`);
    } catch (err) {
      if (attempt === 3) throw err;
      console.warn(`Overpass request failed: ${(err as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 30_000 * attempt));
  }
  throw new Error("Overpass did not answer after 3 attempts");
}

async function loadVenues(): Promise<OsmVenue[]> {
  if (FROM) {
    const saved = JSON.parse(readFileSync(FROM, "utf8")) as SavedVenues;
    console.log(`Using ${saved.venues.length} venues saved in ${FROM} on ${saved.fetchedAt}.`);
    return saved.venues;
  }
  const venues = normalizeOverpass(await fetchOverpass());
  if (OUT) {
    const saved: SavedVenues = {
      attribution: "© OpenStreetMap contributors",
      license: "Open Database License (ODbL) 1.0: https://www.openstreetmap.org/copyright",
      fetchedAt: new Date().toISOString(),
      venues,
    };
    // One venue per line: small, and a refresh shows which venues changed.
    const { venues: list, ...credit } = saved;
    const lines = list.map((v) => JSON.stringify(v)).join(",\n");
    writeFileSync(OUT, `${JSON.stringify(credit).slice(0, -1)},"venues":[\n${lines}\n]}\n`);
    console.log(`Saved ${venues.length} venues to ${OUT}.`);
  }
  return venues;
}

function printSummary(venues: OsmVenue[]) {
  const stats = summarize(venues);
  const share = Math.round((stats.withHours / (stats.total || 1)) * 100);
  console.log(`\nOpenStreetMap venues: ${stats.total}`);
  console.log(`  with opening hours: ${stats.withHours} (${share}%)`);
  for (const [type, count] of Object.entries(stats.byType).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${type.padEnd(14)} ${count}`);
  }
}

const venues = await loadVenues();
printSummary(venues);
if (DRY_RUN) {
  console.log("\nDry run: nothing was written to the database.");
  process.exit(0);
}

const database = loadDatabaseEnv({ staging: STAGING });
if (!database.ok) {
  console.error(`\n${database.error}`);
  process.exit(1);
}
// Say which database is written to (its host only, never the password).
console.log(`\nWriting to the ${STAGING ? "staging " : ""}database at ${database.host}.`);

const { db, disconnectDb } = await import("../src/server/db/client.ts");
try {
  const { plan, seeded } = await syncVenues(db(), venues, { force: FORCE });
  console.log(`\nHand-picked venues matched to OSM: ${plan.matchedCurated.length}`);
  for (const m of plan.matchedCurated)
    console.log(`  ${m.id.padEnd(4)} ${m.name}  ↔  ${m.osmName}`);
  console.log(
    `Hand-picked venues not found in OSM (kept as they are): ${plan.unmatchedCurated.length}`,
  );
  for (const m of plan.unmatchedCurated) console.log(`  ${m.id.padEnd(4)} ${m.name}`);
  console.log(
    `\nDone: ${plan.creates.length} new, ${plan.updates.length} updated, ` +
      `${plan.deactivate.length} hidden (no longer in OSM), ${seeded} hand-picked venues added.`,
  );
} catch (err) {
  console.error(`\nVenue sync failed: ${(err as Error).message}`);
  process.exitCode = 1;
  if (!(err instanceof SyncRefused)) console.error(err);
} finally {
  await disconnectDb();
}
