// How long since a player last used the app, as the admins' ticker shows it beside venue owners.

/** Quiet this many days: yellow ("getting there"). */
export const QUIET_DAYS = 30;
/** Quiet this many days (or never seen): red ("inactive for a while"). */
export const INACTIVE_DAYS = 90;

export type Activity = "ACTIVE" | "QUIET" | "INACTIVE";

export function activityOf(lastActiveAt: Date | string | null | undefined, now = new Date()) {
  if (!lastActiveAt) return "INACTIVE" as Activity;
  const days = (now.getTime() - new Date(lastActiveAt).getTime()) / 86_400_000;
  if (days >= INACTIVE_DAYS) return "INACTIVE" as Activity;
  if (days >= QUIET_DAYS) return "QUIET" as Activity;
  return "ACTIVE" as Activity;
}

/** "today", "3 days ago", "5 months ago", or "never". */
export function lastSeenText(lastActiveAt: Date | string | null | undefined, now = new Date()) {
  if (!lastActiveAt) return "never";
  const days = Math.floor((now.getTime() - new Date(lastActiveAt).getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 60) return `${days} day${days === 1 ? "" : "s"} ago`;
  return `${Math.floor(days / 30)} months ago`;
}
