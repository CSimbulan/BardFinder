// Imports the next 60 days of Toronto music events from Ticketmaster's Discovery API into the
// database that DATABASE_URL points at (from the environment, else .env.local). Meant to run daily
// on GitHub Actions (.github/workflows/sync-events.yml), which stays off until it's switched on.
//
//   npm run sync:events                 fetch and save (needs TICKETMASTER_API_KEY)
//   npm run sync:events -- --dry-run    fetch and report only; writes nothing to the database
//
// Extra flags:
//   --out <file>    also save what Ticketmaster returned to a file
//   --from <file>   use a saved file instead of fetching (no key needed), e.g.
//                   prisma/seed/ticketmaster-sample.json (made-up events)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  DUPLICATES,
  ImportRefused,
  importTicketmasterEvents,
} from "../src/server/events/import.ts";
import {
  IMPORT_DAYS_AHEAD,
  fetchTicketmasterEvents,
  mapTicketmasterEvent,
  type ImportedEvent,
  type SavedTicketmaster,
  type TmEvent,
} from "../src/server/events/ticketmaster.ts";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const DRY_RUN = flag("--dry-run");
const OUT = option("--out");
const FROM = option("--from");

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const now = new Date();

async function loadEvents(): Promise<TmEvent[]> {
  if (FROM) {
    const saved = JSON.parse(readFileSync(FROM, "utf8")) as SavedTicketmaster;
    console.log(`Using ${saved.events.length} events saved in ${FROM} on ${saved.fetchedAt}.`);
    return saved.events;
  }
  const apiKey = process.env.TICKETMASTER_API_KEY;
  if (!apiKey) {
    console.error("TICKETMASTER_API_KEY isn't set (in the environment or .env.local).");
    process.exit(1);
  }
  console.log(
    `Fetching Toronto music events for the next ${IMPORT_DAYS_AHEAD} days from Ticketmaster…`,
  );
  const events = await fetchTicketmasterEvents({ apiKey, from: now, log: console.log });
  if (OUT) {
    const saved: SavedTicketmaster = { fetchedAt: now.toISOString(), events };
    const lines = events.map((e) => JSON.stringify(e)).join(",\n");
    writeFileSync(
      OUT,
      `{"fetchedAt":${JSON.stringify(saved.fetchedAt)},"events":[\n${lines}\n]}\n`,
    );
    console.log(`Saved ${events.length} events to ${OUT}.`);
  }
  return events;
}

const raw = await loadEvents();
const events: ImportedEvent[] = [];
const skipped = new Map<string, number>();
for (const e of raw) {
  const m = mapTicketmasterEvent(e);
  if ("event" in m) events.push(m.event);
  else skipped.set(m.skipped, (skipped.get(m.skipped) ?? 0) + 1);
}
console.log(`\nTicketmaster events: ${raw.length}, usable: ${events.length}`);
for (const [reason, count] of skipped) console.log(`  left out (${reason}): ${count}`);

if (DRY_RUN) {
  console.log("\nDry run: nothing was written to the database.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.error("\nDATABASE_URL isn't set (in the environment or .env.local).");
  process.exit(1);
}
// Say which database is written to (its host only, never the password).
const host = new URL(process.env.DATABASE_URL).hostname;
// Saved files (like the made-up sample) only ever go into a local database.
if (FROM && !["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
  console.error(
    `\n--from only writes to a local database, not ${host}. Use --dry-run to check a file.`,
  );
  process.exit(1);
}
console.log(`\nWriting to the database at ${host}.`);

const { db, disconnectDb } = await import("../src/server/db/client.ts");
try {
  const result = await importTicketmasterEvents(db(), events, {
    now,
    // From a saved file the dates searched are unknown, so nothing is taken down for being missing.
    windowEnd: FROM ? now : new Date(now.getTime() + IMPORT_DAYS_AHEAD * 86_400_000),
  });
  console.log(`\nVenues matched to ours: ${result.venuesMatched.size}`);
  for (const [name, id] of result.venuesMatched) console.log(`  ${name}  →  ${id}`);
  console.log(`Venues added from Ticketmaster: ${result.venuesCreated.length}`);
  for (const line of result.venuesCreated) console.log(`  ${line}`);
  console.log(
    `\nShows someone already posted (policy: ${DUPLICATES}): ${result.duplicates.length}`,
  );
  for (const d of result.duplicates) {
    console.log(`  ${d.day} at ${d.venueId}: ${d.imported}  ↔  ${d.userEvent}`);
  }
  console.log(
    `\nDone: ${result.created} new, ${result.updated} updated, ${result.unchanged} unchanged, ` +
      `${result.removed} taken down (no longer listed).`,
  );
} catch (err) {
  console.error(`\nEvent import failed: ${(err as Error).message}`);
  process.exitCode = 1;
  if (!(err instanceof ImportRefused)) console.error(err);
} finally {
  await disconnectDb();
}
