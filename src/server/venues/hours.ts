// Checks opening hours an owner or admin enters (OpenStreetMap's opening_hours format) before
// they're saved, with the same parser the venue page uses to show them.
import OpeningHours from "opening_hours";

export const HOURS_MAX = 255;

/** Whether the parser understands these hours. */
export function validHours(hours: string): boolean {
  if (!hours.trim() || hours.length > HOURS_MAX) return false;
  try {
    new OpeningHours(hours, null, { locale: "en" } as never);
    return true;
  } catch {
    return false;
  }
}
