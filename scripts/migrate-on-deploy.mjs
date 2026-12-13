// Runs before `npm run build`. On Vercel's production build (merged code on main) it applies any
// new migrations to the live database first, so the live site never runs code ahead of its
// database. Everywhere else (your computer, preview builds of branches) it does nothing: a
// branch's migrations must never reach the shared database before they're merged.
// Neon's pooled address can't run migrations, so DIRECT_URL (the direct address) wins when set.
import { spawnSync } from "node:child_process";

const env = process.env.VERCEL_ENV;
const branch = process.env.VERCEL_GIT_COMMIT_REF;

if (env !== "production" || branch !== "main") {
  console.log(`Migrations: skipped (only Vercel's production build of main applies them).`);
  process.exit(0);
}

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("Migrations: DATABASE_URL isn't set in Vercel, so they can't be applied.");
  process.exit(1);
}

console.log("Migrations: applying any new ones to the live database…");
const run = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, DATABASE_URL: url },
});
// A failed migration stops the deploy, so the old version stays live.
process.exit(run.status ?? 1);
