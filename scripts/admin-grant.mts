// Makes an account an admin (or takes it away) in the database DATABASE_URL points at (from the
// environment, else .env.local). Admins can open each venue's printable QR code page.
//
//   npm run admin:grant -- someone@example.com        (or their username)
//   npm run admin:grant -- someone@example.com --revoke
//
// With `npm run dev:local`, tick "Sign in as an admin" on the dev sign-in form instead.
import { existsSync } from "node:fs";

const args = process.argv.slice(2);
const revoke = args.includes("--revoke");
const login = args.find((a) => !a.startsWith("--"));
if (!login) {
  console.error("Usage: npm run admin:grant -- <email or username> [--revoke]");
  process.exit(1);
}

if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL isn't set (in the environment or .env.local).");
  process.exit(1);
}

const { db, disconnectDb } = await import("../src/server/db/client.ts");
try {
  const where = login.includes("@")
    ? { email: login.trim().toLowerCase() }
    : { usernameKey: login.trim().toLowerCase() };
  const user = await db().user.findUnique({ where, select: { id: true, email: true } });
  if (!user) {
    console.error(
      `No account matches "${login}" in the database at ${new URL(process.env.DATABASE_URL).host}.`,
    );
    process.exitCode = 1;
  } else {
    await db().user.update({ where: { id: user.id }, data: { role: revoke ? "USER" : "ADMIN" } });
    console.log(`${user.email} is ${revoke ? "no longer an admin" : "now an admin"}.`);
  }
} finally {
  await disconnectDb();
}
