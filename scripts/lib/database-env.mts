// Where the database scripts (sync:venues, admin:grant, staging:account) get DATABASE_URL.
//
// Normally: the environment, else .env.local (your development database).
// With --staging: only .env.staging (the staging database's connection string, pooling off),
// replacing any DATABASE_URL already in the environment, so a script can't write to another
// database by accident. Both files are git-ignored (.gitignore has `.env*`).
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export const STAGING_ENV_FILE = ".env.staging";

export type DatabaseEnv = { ok: true; url: string; host: string } | { ok: false; error: string };

/**
 * The connection string to use and its host (to print: never the password). Sets
 * process.env.DATABASE_URL, which the app's database client reads.
 */
export function loadDatabaseEnv(
  { staging }: { staging: boolean },
  env: Record<string, string | undefined> = process.env,
  readFile: (path: string) => string | null = (path) =>
    existsSync(path) ? readFileSync(path, "utf8") : null,
): DatabaseEnv {
  let url: string | undefined;
  if (staging) {
    const text = readFile(STAGING_ENV_FILE);
    if (text === null) {
      return {
        ok: false,
        error:
          `${STAGING_ENV_FILE} doesn't exist. Make it in the project folder with one line: ` +
          `DATABASE_URL="<the staging Neon connection string, pooling off>".`,
      };
    }
    url = parseEnv(text).DATABASE_URL?.trim();
    if (!url) return { ok: false, error: `${STAGING_ENV_FILE} has no DATABASE_URL.` };
  } else {
    url = env.DATABASE_URL?.trim();
    if (!url) {
      const text = readFile(".env.local");
      url = text === null ? undefined : parseEnv(text).DATABASE_URL?.trim();
    }
    if (!url)
      return { ok: false, error: "DATABASE_URL isn't set (in the environment or .env.local)." };
  }
  let host: string;
  try {
    host = new URL(url).host;
  } catch {
    return { ok: false, error: "DATABASE_URL isn't a valid connection string." };
  }
  env.DATABASE_URL = url;
  return { ok: true, url, host };
}
