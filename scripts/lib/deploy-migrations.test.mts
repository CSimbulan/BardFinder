import { describe, expect, it } from "vitest";
import { decideMigration } from "./deploy-migrations.mts";

const DIRECT =
  "postgresql://owner:secret@ep-cool-name-123.us-east-2.aws.neon.tech/neondb?sslmode=require";

describe("decideMigration", () => {
  it("skips outside Vercel production builds", () => {
    expect(decideMigration({ DIRECT_URL: DIRECT }).action).toBe("skip");
    expect(decideMigration({ VERCEL_ENV: "preview", DIRECT_URL: DIRECT }).action).toBe("skip");
    expect(decideMigration({ VERCEL_ENV: "development", DIRECT_URL: DIRECT }).action).toBe("skip");
  });

  it("fails a production build without DIRECT_URL", () => {
    expect(decideMigration({ VERCEL_ENV: "production" }).action).toBe("fail");
    expect(decideMigration({ VERCEL_ENV: "production", DIRECT_URL: "  " }).action).toBe("fail");
  });

  it("never falls back to DATABASE_URL", () => {
    expect(decideMigration({ VERCEL_ENV: "production", DATABASE_URL: DIRECT }).action).toBe("fail");
  });

  it("fails on a bad or pooled connection string", () => {
    expect(decideMigration({ VERCEL_ENV: "production", DIRECT_URL: "not a url" }).action).toBe(
      "fail",
    );
    const pooled = DIRECT.replace("ep-cool-name-123", "ep-cool-name-123-pooler");
    expect(decideMigration({ VERCEL_ENV: "production", DIRECT_URL: pooled }).action).toBe("fail");
  });

  it("runs on a production build with a direct string, reporting the host only", () => {
    const decision = decideMigration({ VERCEL_ENV: "production", DIRECT_URL: DIRECT });
    expect(decision).toEqual({
      action: "run",
      url: DIRECT,
      host: "ep-cool-name-123.us-east-2.aws.neon.tech",
    });
    expect(JSON.stringify(decision.action === "run" && decision.host)).not.toContain("secret");
  });
});
