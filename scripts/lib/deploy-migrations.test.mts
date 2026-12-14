import { describe, expect, it } from "vitest";
import { decideMigration, STAGING_BRANCH } from "./deploy-migrations.mts";

const DIRECT =
  "postgresql://owner:secret@ep-cool-name-123.us-east-2.aws.neon.tech/neondb?sslmode=require";
const STAGING = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: STAGING_BRANCH };

describe("decideMigration", () => {
  it("skips outside Vercel production and staging builds", () => {
    expect(decideMigration({ DIRECT_URL: DIRECT }).action).toBe("skip");
    expect(decideMigration({ VERCEL_ENV: "development", DIRECT_URL: DIRECT }).action).toBe("skip");
  });

  it("skips preview builds of other branches, even with DIRECT_URL set", () => {
    expect(STAGING_BRANCH).toBe("staging");
    expect(decideMigration({ VERCEL_ENV: "preview", DIRECT_URL: DIRECT }).action).toBe("skip");
    // main is the live site's branch: only its Production builds migrate.
    expect(
      decideMigration({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "main", DIRECT_URL: DIRECT })
        .action,
    ).toBe("skip");
    expect(
      decideMigration({
        VERCEL_ENV: "preview",
        VERCEL_GIT_COMMIT_REF: "some-feature",
        DIRECT_URL: DIRECT,
      }).action,
    ).toBe("skip");
  });

  it("fails a production or staging build without DIRECT_URL", () => {
    expect(decideMigration({ VERCEL_ENV: "production" }).action).toBe("fail");
    expect(decideMigration({ VERCEL_ENV: "production", DIRECT_URL: "  " }).action).toBe("fail");
    const staging = decideMigration(STAGING);
    expect(staging.action).toBe("fail");
    expect(staging.action === "fail" && staging.reason).toContain(`Git branch "${STAGING_BRANCH}"`);
  });

  it("never falls back to DATABASE_URL", () => {
    expect(decideMigration({ VERCEL_ENV: "production", DATABASE_URL: DIRECT }).action).toBe("fail");
    expect(decideMigration({ ...STAGING, DATABASE_URL: DIRECT }).action).toBe("fail");
  });

  it("fails on a bad or pooled connection string", () => {
    expect(decideMigration({ VERCEL_ENV: "production", DIRECT_URL: "not a url" }).action).toBe(
      "fail",
    );
    const pooled = DIRECT.replace("ep-cool-name-123", "ep-cool-name-123-pooler");
    expect(decideMigration({ VERCEL_ENV: "production", DIRECT_URL: pooled }).action).toBe("fail");
    expect(decideMigration({ ...STAGING, DIRECT_URL: pooled }).action).toBe("fail");
  });

  it("runs on a production build with a direct string, reporting the host only", () => {
    const decision = decideMigration({ VERCEL_ENV: "production", DIRECT_URL: DIRECT });
    expect(decision).toEqual({
      action: "run",
      url: DIRECT,
      host: "ep-cool-name-123.us-east-2.aws.neon.tech",
      site: "production",
    });
    expect(JSON.stringify(decision.action === "run" && decision.host)).not.toContain("secret");
  });

  it("runs on a staging build (a preview of the staging branch)", () => {
    expect(decideMigration({ ...STAGING, DIRECT_URL: DIRECT })).toEqual({
      action: "run",
      url: DIRECT,
      host: "ep-cool-name-123.us-east-2.aws.neon.tech",
      site: "staging",
    });
  });
});
