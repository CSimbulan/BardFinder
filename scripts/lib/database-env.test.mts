import { describe, expect, it } from "vitest";
import { loadDatabaseEnv } from "./database-env.mts";

const DEV = "postgresql://me:pw@ep-dev-1.aws.neon.tech/neondb?sslmode=require";
const STAGING = "postgresql://me:pw@ep-staging-2.aws.neon.tech/neondb?sslmode=require";
const files =
  (map: Record<string, string>) =>
  (path: string): string | null =>
    map[path] ?? null;

describe("loadDatabaseEnv", () => {
  it("uses the environment, else .env.local", () => {
    const env: Record<string, string | undefined> = { DATABASE_URL: DEV };
    expect(loadDatabaseEnv({ staging: false }, env, files({}))).toMatchObject({
      ok: true,
      host: "ep-dev-1.aws.neon.tech",
    });
    const empty: Record<string, string | undefined> = {};
    const local = files({ ".env.local": `DATABASE_URL="${DEV}"\nAUTH_SECRET="x"\n` });
    expect(loadDatabaseEnv({ staging: false }, empty, local)).toMatchObject({ ok: true, url: DEV });
    expect(empty.DATABASE_URL).toBe(DEV);
    expect(loadDatabaseEnv({ staging: false }, {}, files({})).ok).toBe(false);
  });

  it("with --staging, reads only .env.staging, even over the environment", () => {
    const env: Record<string, string | undefined> = { DATABASE_URL: DEV };
    const read = files({
      ".env.local": `DATABASE_URL="${DEV}"`,
      ".env.staging": `DATABASE_URL="${STAGING}"`,
    });
    expect(loadDatabaseEnv({ staging: true }, env, read)).toEqual({
      ok: true,
      url: STAGING,
      host: "ep-staging-2.aws.neon.tech",
    });
    expect(env.DATABASE_URL).toBe(STAGING);
  });

  it("with --staging, refuses without .env.staging or its DATABASE_URL", () => {
    const env: Record<string, string | undefined> = { DATABASE_URL: DEV };
    const missing = loadDatabaseEnv(
      { staging: true },
      env,
      files({ ".env.local": `DATABASE_URL="${DEV}"` }),
    );
    expect(missing.ok).toBe(false);
    expect(!missing.ok && missing.error).toContain(".env.staging doesn't exist");
    expect(loadDatabaseEnv({ staging: true }, env, files({ ".env.staging": "# nothing" })).ok).toBe(
      false,
    );
    // The environment's DATABASE_URL is left alone when it refuses.
    expect(env.DATABASE_URL).toBe(DEV);
  });

  it("refuses a string that isn't a URL", () => {
    expect(loadDatabaseEnv({ staging: false }, { DATABASE_URL: "nope" }, files({})).ok).toBe(false);
  });
});
