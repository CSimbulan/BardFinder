// Runs `next dev` against a throwaway local Postgres (embedded-postgres), with the migrations
// applied, the hand-picked venues and sample events loaded, dev sign-in on and emails printed to
// the log. Used for browser checks and by the Playwright tests. Data is lost when it stops, and
// it never touches the Neon database: the process env below wins over .env.local.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { seedHandPickedVenues, seedSampleEvents } from "../src/server/db/seed.ts";
import { migrate, startLocalPostgres } from "./lib/local-postgres.mts";

const port = process.env.PORT ?? "3000";

const pg = await startLocalPostgres({ quiet: true });
await pg.createDatabase("bardfinder");
const url = pg.url("bardfinder");
console.log(`Local Postgres at ${url}`);
await migrate(url);

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const venues = await seedHandPickedVenues(prisma);
const events = await seedSampleEvents(prisma);
await prisma.$disconnect();
console.log(`Seeded ${venues} venues and ${events} sample events.`);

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
