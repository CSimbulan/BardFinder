// Check-in rules and streaks, shared by the server (which enforces them) and the pages (which
// explain them). Days are Toronto calendar dates as "YYYY-MM-DD" (see toronto-time.ts).

import { addDays } from "./toronto-time";

/** How close (metres) a location check-in must be to the venue. */
export const GPS_RADIUS_M = 100;
/** The roughest location fix (metres, as the phone reports it) a check-in accepts. */
export const GPS_MAX_ACCURACY_M = 100;
/** A location check-in earns this; a QR check-in earns the venue's points. */
export const GPS_POINTS = 10;
/** Check-ins allowed per Toronto day, across all venues. */
export const CHECK_INS_PER_DAY = 5;

/** The Sunday that starts `day`'s week (weeks run Sunday to Saturday, as in the old app). */
export function weekOf(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return addDays(day, -weekday);
}

/**
 * Weeks in a row with at least one check-in, counting back from this week, or from last week
 * while this week has none yet (so a streak doesn't vanish on Sunday morning).
 */
export function weekStreak(checkInDays: Iterable<string>, today: string): number {
  const weeks = new Set([...checkInDays].map(weekOf));
  let week = weekOf(today);
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week) && streak < 520) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

/** Days in a row with a check-in, ending on `lastDay` (0 when there's none that day). */
export function dayStreak(checkInDays: Iterable<string>, lastDay: string): number {
  const days = new Set(checkInDays);
  let day = lastDay;
  let streak = 0;
  while (days.has(day) && streak < 3660) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/** The badge beside a week streak, as on the old profile. */
export function streakFlame(weeks: number): string {
  return weeks >= 8 ? "🌟" : weeks >= 4 ? "🔥" : weeks >= 2 ? "✨" : "🎵";
}
