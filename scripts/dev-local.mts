// Runs `next dev` against a throwaway local Postgres (embedded-postgres), with the migrations
// applied, the venues (hand-picked plus a saved copy of OpenStreetMap's) and sample events loaded,
// dev sign-in on and emails printed to the log. Used for browser checks and by the Playwright
// tests. Data is lost when it stops, and it never touches the Neon database: the process env
// below wins over .env.local.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { seedSampleEvents, seedSampleTicketmaster } from "../src/server/db/seed.ts";
import type { SavedTicketmaster } from "../src/server/events/ticketmaster.ts";
import { syncVenues, type SavedVenues } from "../src/server/venues/sync.ts";
import { migrate, startLocalPostgres } from "./lib/local-postgres.mts";

const port = process.env.PORT ?? "3000";

const pg = await startLocalPostgres({ quiet: true });
await pg.createDatabase("bardfinder");
const url = pg.url("bardfinder");
console.log(`Local Postgres at ${url}`);
await migrate(url);

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
// The same sync the weekly job runs, from the copy saved in the repo (refresh it with
// `npm run sync:venues -- --dry-run --out prisma/seed/osm-venues-toronto.json`).
const saved = JSON.parse(
  readFileSync("prisma/seed/osm-venues-toronto.json", "utf8"),
) as SavedVenues;
await syncVenues(prisma, saved.venues);
const venues = await prisma.venue.count({ where: { active: true } });
const events = await seedSampleEvents(prisma);
// Made-up shows in Ticketmaster's format, as the daily import would save them.
const imported = await seedSampleTicketmaster(
  prisma,
  JSON.parse(readFileSync("prisma/seed/ticketmaster-sample.json", "utf8")) as SavedTicketmaster,
);
await prisma.$disconnect();
console.log(
  `Seeded ${venues} venues, ${events} sample events and ${imported} sample Ticketmaster events.`,
);

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "dev", "--port", port], {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: url,
    AUTH_DEV_LOGIN: "true",
    AUTH_SECRET: process.env.AUTH_SECRET || randomBytes(32).toString("base64"),
    // Emails go to the server log instead of Brevo.
    BREVO_API_KEY: "",
    // Emailed links and Auth.js callbacks point at this server, whatever .env.local says.
    AUTH_URL: `http://localhost:${port}`,
  },
});

let stopping = false;
async function shutdown(code: number) {
  if (stopping) return;
  stopping = true;
  await pg.stop().catch(() => {});
  process.exit(code);
}
child.on("exit", (code) => void shutdown(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => child.kill(signal));
}
