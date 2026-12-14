// Decides whether a build should apply the database migrations (scripts/migrate-on-deploy.mts).
// Kept apart from the script so the rules can be tested without running Prisma.

/** The branch staging runs from: its Vercel preview builds migrate the staging database. */
export const STAGING_BRANCH = "staging";

export type MigrationDecision =
  | { action: "skip"; reason: string }
  | { action: "fail"; reason: string }
  | { action: "run"; url: string; host: string; site: "production" | "staging" };

/**
 * Production builds and staging builds (Vercel previews of STAGING_BRANCH) migrate, each with its
 * own DIRECT_URL: that site's database connection string with pooling off (Prisma's migrations need
 * a direct connection). In Vercel, DIRECT_URL is set twice: Production only (the live database)
 * and Preview for the staging branch only (the staging database). Other preview builds, local
 * builds and CI never touch a database here.
 */
export function decideMigration(env: Record<string, string | undefined>): MigrationDecision {
  let site: "production" | "staging";
  if (env.VERCEL_ENV === "production") {
    site = "production";
  } else if (env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === STAGING_BRANCH) {
    site = "staging";
  } else {
    return { action: "skip", reason: "not a Vercel production or staging build" };
  }
  const where =
    site === "production"
      ? "Production only: the production Neon connection string"
      : `Preview, Git branch "${STAGING_BRANCH}" only: the staging Neon connection string`;
  const url = env.DIRECT_URL?.trim();
  if (!url) {
    return {
      action: "fail",
      reason:
        `DIRECT_URL isn't set for this ${site} build. Add it in Vercel (Settings → Environment ` +
        `Variables, ${where}, with connection pooling off).`,
    };
  }
  let host: string;
  try {
    host = new URL(url).host;
  } catch {
    return { action: "fail", reason: "DIRECT_URL isn't a valid connection string." };
  }
  if (host.includes("-pooler")) {
    return {
      action: "fail",
      reason:
        "DIRECT_URL points at Neon's connection pooler. Copy the string again with connection pooling off.",
    };
  }
  return { action: "run", url, host, site };
}
