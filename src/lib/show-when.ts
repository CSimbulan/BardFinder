import { showDate } from "./events";
import { addDays } from "./toronto-time";

// The Shows page's quick "when" chips. Pure, so the page and tests share it.

/** The days that count as "this weekend" from `today`: Friday to Sunday, from today if it's one. */
export function weekendDays(today: string): string[] {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  const toFriday = (5 - weekday + 7) % 7;
  if (weekday === 0) return [today];
  if (weekday === 6) return [today, addDays(today, 1)];
  const friday = addDays(today, toFriday);
  return [friday, addDays(friday, 1), addDays(friday, 2)];
}

/** Whether a show starting at `startsAt` is on this weekend. */
export const isThisWeekend = (startsAt: string, today: string) =>
  weekendDays(today).includes(showDate(startsAt));
