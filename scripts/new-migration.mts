// Create a migration for changes in prisma/schema.prisma: starts a throwaway Postgres, applies the
// existing migrations, then lets Prisma write the new one into prisma/migrations.
//   npm run db:migrate -- --name add-something            (create and check it applies)
//   npm run db:migrate -- --name add-something --create-only   (to hand-edit the SQL first)
import { migrate, runPrisma, startLocalPostgres } from "./lib/local-postgres.mts";

const args = process.argv.slice(2);
if (!args.includes("--name")) {
  console.error("Usage: npm run db:migrate -- --name what-changed [--create-only]");
  process.exit(1);
}

const pg = await startLocalPostgres({ quiet: true });
try {
  await pg.createDatabase("bardfinder");
  const url = pg.url("bardfinder");
  await migrate(url);
  await runPrisma(["migrate", "dev", ...args], url);
} finally {
  await pg.stop();
}
