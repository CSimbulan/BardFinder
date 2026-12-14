// Decides whether a build should apply the database migrations (scripts/migrate-on-deploy.mts).
// Kept apart from the script so the rules can be tested without running Prisma.

export type MigrationDecision =
  | { action: "skip"; reason: string }
  | { action: "fail"; reason: string }
  | { action: "run"; url: string; host: string };

/**
 * Only Vercel's Production builds migrate, and only with DIRECT_URL: the production database's
 * connection string with pooling off (Prisma's migrations need a direct connection). Preview
 * builds, local builds and CI never touch a database here.
 */
export function decideMigration(env: Record<string, string | undefined>): MigrationDecision {
  if (env.VERCEL_ENV !== "production") {
    return { action: "skip", reason: "not a Vercel production build" };
  }
  const url = env.DIRECT_URL?.trim();
  if (!url) {
    return {
      action: "fail",
      reason:
        "DIRECT_URL isn't set. Add it in Vercel (Settings → Environment Variables, Production only): " +
        "the production Neon connection string with connection pooling off.",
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
  return { action: "run", url, host };
}
