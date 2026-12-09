// Runs before `npm run dev` (npm's predev hook). Plain `next dev` reads its database and auth
// secret from .env.local; without them every page fails with Auth.js and Prisma errors. Say so
// plainly and point at `npm run dev:local`, which needs no settings.
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const missing = ["DATABASE_URL", "AUTH_SECRET"].filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(
    `\nnpm run dev needs ${missing.join(" and ")} in .env.local (see .env.example).\n` +
      "To run on a throwaway local database instead, use: npm run dev:local\n",
  );
  process.exit(1);
}
