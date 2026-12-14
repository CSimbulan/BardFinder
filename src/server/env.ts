// Production settings: what has to be set, and the site's own address. Framework-free (no
// next/*), so the health check, instrumentation and tests can all use it.

type Env = Record<string, string | undefined>;

const isProduction = (env: Env) => env.NODE_ENV === "production";
/** Vercel preview deployments (one per pull request) have their own address in VERCEL_URL. */
const isVercelPreview = (env: Env) => env.VERCEL_ENV === "preview";

/**
 * The test site: any Vercel preview deployment, which is staging (the `main` branch) and the
 * previews of other branches. The live site is Vercel's Production. Staging is public, so it takes
 * no sign-ups (test accounts are made with `npm run staging:account`), shows a "test site" bar
 * and asks search engines to skip it. Keyed on Vercel's own variable so it can't be forgotten.
 */
export const isStaging = (env: Env = process.env) => isVercelPreview(env);

/** Shown when someone tries to make an account on the test site. */
export const STAGING_SIGN_UP_MESSAGE =
  "New accounts can't be made on the test site. Ask the team for a test account.";

/**
 * The environment variables a production server needs that aren't set (an empty list in
 * development and tests). AUTH_URL isn't needed on Vercel previews, whose address changes.
 */
export function missingProductionEnv(env: Env = process.env): string[] {
  if (!isProduction(env)) return [];
  const required = ["DATABASE_URL", "AUTH_SECRET", "BREVO_API_KEY", "EMAIL_FROM", "CONTACT_EMAIL"];
  if (!isVercelPreview(env)) required.push("AUTH_URL");
  return required.filter((name) => !env[name]?.trim());
}

/**
 * Where people write about privacy, their account or the terms (shown on Settings, /privacy,
 * /terms and /guidelines): CONTACT_EMAIL, else the site's own privacy address.
 */
export const DEFAULT_CONTACT_EMAIL = "privacy@bard.website";

export function contactEmail(env: Env = process.env): string {
  return env.CONTACT_EMAIL?.trim() || DEFAULT_CONTACT_EMAIL;
}

/**
 * Where support requests are emailed: SUPPORT_EMAILS (comma-separated), else CONTACT_EMAIL, else
 * nobody (admins still see requests in their Inbox).
 */
export function supportEmails(env: Env = process.env): string[] {
  const list = env.SUPPORT_EMAILS?.trim() || env.CONTACT_EMAIL?.trim() || "";
  return [...new Set(list.split(",").map((e) => e.trim().toLowerCase()))].filter((e) =>
    e.includes("@"),
  );
}

/**
 * The site's address for links in emails, e.g. "https://bardfinder.app": AUTH_URL, else the
 * deployment's own Vercel address, else null (the caller falls back to the request's Host,
 * which is only safe locally: a forged Host would put another site's address in the link).
 */
export function configuredSiteUrl(env: Env = process.env): string | null {
  const fromAuthUrl = env.AUTH_URL?.trim();
  if (fromAuthUrl) {
    try {
      return new URL(fromAuthUrl).origin;
    } catch {
      // Not a URL: ignore it here; Auth.js reports a bad AUTH_URL itself.
    }
  }
  const vercelUrl = env.VERCEL_URL?.trim();
  return vercelUrl ? `https://${vercelUrl}` : null;
}
