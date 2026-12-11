// Small helpers for the Inbox, shared by the screen and its tests.

/** "just now", "5 min ago", "3 h ago", "2 days ago", or the date for older notices. */
export function noticeAge(createdAt: string | Date, now: Date = new Date()): string {
  const then = new Date(createdAt);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? "1 day ago" : `${days} days ago`;
  return then.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    timeZone: "America/Toronto",
  });
}

/** How often the Inbox badge checks for new notices while the app is on screen. */
export const INBOX_POLL_MS = 15_000;

/** Notices older than this don't pop up (they were sent while the app was closed). */
export const NOTICE_POPUP_MAX_AGE_MS = 10 * 60_000;

/**
 * Whether a notice should pop up: it's new since the last one that popped up (or was dismissed),
 * recent, and the player isn't already looking at their Inbox.
 */
export function shouldPopUp(
  notice: { id: string; createdAt: string | Date } | null | undefined,
  lastShownId: string | null,
  pathname: string,
  now: Date = new Date(),
): boolean {
  if (!notice || notice.id === lastShownId || pathname.startsWith("/inbox")) return false;
  return now.getTime() - new Date(notice.createdAt).getTime() <= NOTICE_POPUP_MAX_AGE_MS;
}
