// Fixed-window limits kept in Postgres, so they hold across server instances (Vercel runs many).
// Framework-free, like the rest of src/server.

import { db } from "./db/client";

/**
 * Count one use of `key` and return the count in the current window, which starts at the
 * window's first use and lasts `windowMs`. One atomic statement, so parallel uses all count.
 */
export async function countHit(
  table: "RateLimit" | "SignInFailure",
  key: string,
  windowMs: number,
): Promise<number> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  // The table name can't be a bind parameter; it's one of two fixed names, never user input.
  const keyColumn = table === "RateLimit" ? "key" : "email";
  const rows = await db().$queryRawUnsafe<{ count: number }[]>(
    `INSERT INTO "${table}" ("${keyColumn}", "count", "expiresAt") VALUES ($1, 1, $2)
     ON CONFLICT ("${keyColumn}") DO UPDATE SET
       "count" = CASE WHEN "${table}"."expiresAt" <= $3 THEN 1 ELSE "${table}"."count" + 1 END,
       "expiresAt" = CASE WHEN "${table}"."expiresAt" <= $3 THEN $2 ELSE "${table}"."expiresAt" END
     RETURNING "count"`,
    key,
    expiresAt,
    now,
  );
  return Number(rows[0]!.count);
}

/**
 * Count one use of `key` and say whether it's over the limit: `max` uses per `windowMs`. Uses
 * beyond the limit still count, so hammering doesn't help. True when this use should be refused.
 */
export async function hitLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  return (await countHit("RateLimit", key, windowMs)) > max;
}

/**
 * The visitor's address from the request headers, for per-visitor limits. Vercel (like most
 * hosts) puts the real client first in X-Forwarded-For. Null without one (local development,
 * tests), where the limits don't apply.
 */
export function clientIp(headers: { get(name: string): string | null }): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || null;
}

/** Per-visitor limits on forms that create accounts or send email. */
export const FORM_LIMITS = {
  signUp: { max: 5, windowMs: 60 * 60 * 1000 },
  passwordEmail: { max: 5, windowMs: 60 * 60 * 1000 },
} as const;

export const TOO_MANY_FROM_NETWORK = "Too many attempts from your network. Try again later.";
