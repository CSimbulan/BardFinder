// Makes a test account on staging, which takes no sign-ups. Writes only to the staging database:
// its connection string comes from .env.staging (DATABASE_URL="...", pooling off), never from
// .env.local or the shell.
//
//   npm run staging:account -- tester@example.com tester_1
//   npm run staging:account -- you@example.com your_name --admin
//
// The account gets the usual player profile, its email counts as confirmed, and no email is sent.
// A password is made up and printed here once: pass it to the tester, who can change it in
// Settings (or use Forgot Password on staging).
import { randomInt } from "node:crypto";
import { loadDatabaseEnv, STAGING_ENV_FILE } from "./lib/database-env.mts";

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

const args = process.argv.slice(2);
const admin = args.includes("--admin");
const [email, username] = args.filter((a) => !a.startsWith("--"));
if (!email || !username) {
  console.error("Usage: npm run staging:account -- <email> <username> [--admin]");
  process.exit(1);
}

const database = loadDatabaseEnv({ staging: true });
if (!database.ok) {
  console.error(database.error);
  process.exit(1);
}
console.log(`Staging database (from ${STAGING_ENV_FILE}): ${database.host}`);

const { AccountError, createAccount } = await import("../src/server/auth/accounts.ts");
const { db, disconnectDb } = await import("../src/server/db/client.ts");
try {
  // 16 random letters and digits: easy to copy, hard to guess.
  const password = Array.from({ length: 16 }, () => CHARS[randomInt(CHARS.length)]).join("");
  const user = await createAccount({ email, username, password }, { emailConfirmed: true });
  if (admin) await db().user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  console.log(
    `\nMade ${admin ? "an admin" : "a"} test account for ${user.email} (username ${user.username}).`,
  );
  console.log(`Password: ${password}`);
  console.log("It isn't shown again. They can change it in Settings → Change Password.");
} catch (err) {
  if (!(err instanceof AccountError)) throw err;
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
