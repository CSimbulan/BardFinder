// Small helpers for the admin tools, kept free of the database so they can be tested on their own.

/** The kinds of thing an admin can look up, each with its own page at /admin/<kind>/<id>. */
export const ADMIN_KINDS = ["venue", "show", "player", "band"] as const;
export type AdminKind = (typeof ADMIN_KINDS)[number];

export const isAdminKind = (value: string): value is AdminKind =>
  (ADMIN_KINDS as readonly string[]).includes(value);

/** The page for one thing. */
export const adminPath = (kind: AdminKind, id: string) =>
  `/admin/${kind}/${encodeURIComponent(id)}`;

/**
 * An email with most of the name hidden: "nova@example.com" → "n•••@example.com". Admin pages
 * show this, never the whole address.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}

/** Whether search text could be a whole email (only an exact email finds an account by it). */
export const looksLikeEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

/** Search needs at least this many letters, so one letter doesn't list everyone. */
export const ADMIN_SEARCH_MIN = 2;
/** Results per kind. */
export const ADMIN_SEARCH_MAX = 8;
