// BardFinder's calendar is Toronto's: "today" for check-in limits, quests and tonight's shows is
// the date in Toronto, whatever the server's or the visitor's time zone. Pure helpers, no
// dependencies, shared by the client and the server.

export const TORONTO_TZ = "America/Toronto";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TORONTO_TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** The Toronto calendar date at `at`, as "YYYY-MM-DD". */
export function torontoDay(at: Date = new Date()): string {
  return dayFormat.format(at);
}

/** How far Toronto's clock is ahead of UTC at `at`, in minutes (−300 in winter, −240 in summer). */
function offsetMinutes(at: Date): number {
  const p = Object.fromEntries(partsFormat.formatToParts(at).map((x) => [x.type, Number(x.value)]));
  const asUtc = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/** The moment it's `time` ("HH:MM", 24-hour) on `day` ("YYYY-MM-DD") in Toronto. */
export function torontoTime(day: string, time: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const wall = Date.UTC(y!, m! - 1, d!, h!, min!);
  // Guess with the offset at the wall time, then correct with the offset at the result (they
  // differ only within hours of a daylight-saving change).
  const first = wall - offsetMinutes(new Date(wall)) * 60_000;
  return new Date(wall - offsetMinutes(new Date(first)) * 60_000);
}

/** `day` moved by `days` calendar days ("YYYY-MM-DD" in and out). */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** A "YYYY-MM-DD" day as the UTC-midnight Date that Postgres `date` columns use. */
export const dayAsDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
