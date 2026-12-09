// Prisma CLI settings (generate, migrate). The app itself connects in src/server/db/client.ts.
// DATABASE_URL comes from the environment, else from .env.local (Prisma doesn't read .env files
// on its own). Variables already set win, so `npm run dev:local` and the tests always use their
// throwaway database, never the one in .env.local.
import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Not needed by `prisma generate`, so a missing value is fine there.
  datasource: { url: process.env.DATABASE_URL },
});
