// Runs before `next build` (npm run build). On Vercel's Production builds it applies any new
// migrations to the production database (`prisma migrate deploy`) through DIRECT_URL; everywhere
// else it does nothing. If a migration fails, the build fails and Vercel keeps the previous
// version live. See "Deploying" in README.md.
import { spawnSync } from "node:child_process";
import { decideMigration } from "./lib/deploy-migrations.mts";

const decision = decideMigration(process.env);

if (decision.action === "skip") {
  console.log(`Database migrations: skipped (${decision.reason}).`);
  process.exit(0);
}
if (decision.action === "fail") {
  console.error(`Database migrations: ${decision.reason}`);
  process.exit(1);
}

// The host only, never the password.
console.log(`Database migrations: applying to ${decision.host}.`);
const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, DATABASE_URL: decision.url },
});
if (result.status !== 0) {
  console.error("Database migrations failed: the build stops here and the live site is unchanged.");
  process.exit(result.status ?? 1);
}
