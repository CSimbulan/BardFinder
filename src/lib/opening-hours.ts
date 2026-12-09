// Turns an OpenStreetMap opening_hours string (e.g. "Mo-Th 16:00-01:00; Fr,Sa 16:00-02:00")
// into "Open now · closes 1 AM" and a weekly table, in the device's time zone (as the old app
// did). The parser is large, so it's only loaded the first time hours are shown.
import { addDays, format, isSameDay, startOfWeek } from "date-fns";

type Parser = typeof import("opening_hours").default;
type Hours = InstanceType<Parser>;

// Holidays are looked up for Ontario.
const TORONTO = {
  lat: "43.6532",
  lon: "-79.3832",
  address: { country_code: "ca", state: "Ontario" },
};

let parserPromise: Promise<Parser> | null = null;
function loadParser(): Promise<Parser> {
  parserPromise ??= import("opening_hours").then((m) => m.default);
  return parserPromise;
}

const time = (date: Date) => format(date, date.getMinutes() ? "h:mm a" : "h a");

function when(date: Date, now: Date) {
  if (isSameDay(date, now)) return time(date);
  // "closes 2 AM" tonight, rather than "closes tomorrow 2 AM".
  if (isSameDay(date, addDays(now, 1)) && date.getHours() < 6) return time(date);
  if (isSameDay(date, addDays(now, 1))) return `tomorrow ${time(date)}`;
  return `${format(date, "EEE")} ${time(date)}`;
}

export type DayHours = { day: string; text: string; isToday: boolean };

/** One row per day, Monday first: { day: "Mon", text: "4 PM – 1 AM", isToday } */
function weeklyTable(oh: Hours, now: Date): DayHours[] {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  // Start a day early so Sunday-night hours that run past midnight aren't shown as Monday 12 AM.
  const intervals = oh.getOpenIntervals(addDays(monday, -1), addDays(monday, 8));
  return Array.from({ length: 7 }, (_, i) => {
    const dayStart = addDays(monday, i);
    const dayEnd = addDays(dayStart, 1);
    const allDay = intervals.some(([from, to]) => from <= dayStart && to >= dayEnd);
    const parts = intervals
      .filter(([from]) => from >= dayStart && from < dayEnd)
      .map(([from, to]) =>
        to.getTime() - from.getTime() >= 86_400_000
          ? "Open 24 hours"
          : `${time(from)} – ${time(to)}`,
      );
    return {
      day: format(dayStart, "EEE"),
      text: allDay ? "Open 24 hours" : parts.join(", ") || "Closed",
      isToday: isSameDay(dayStart, now),
    };
  });
}

export type OpenStatus = {
  isOpen: boolean;
  /** The hours say "unknown" right now (e.g. "open by appointment"). */
  unknown: boolean;
  nextChange: Date | null;
  /** "Open now · closes 2 AM", "Closed · opens tomorrow 4 PM", "Hours vary"… */
  label: string;
  weekly: DayHours[];
};

/** The status at `now`, or null when there are no hours or they can't be understood. */
export async function getOpenStatus(
  hours: string | null | undefined,
  now = new Date(),
): Promise<OpenStatus | null> {
  if (!hours) return null;
  const OpeningHours = await loadParser();
  let oh: Hours;
  try {
    oh = new OpeningHours(hours, TORONTO, { locale: "en" } as never);
  } catch {
    return null;
  }

  const isOpen = oh.getState(now);
  const unknown = oh.getUnknown(now);
  const next = oh.getNextChange(now) ?? null;
  // getNextChange gives up after a while, so "no next change" means always open or always closed.
  let label: string;
  if (unknown) label = "Hours vary";
  else if (isOpen) label = next ? `Open now · closes ${when(next, now)}` : "Open 24 hours";
  else label = next ? `Closed · opens ${when(next, now)}` : "Closed";

  return {
    isOpen: isOpen && !unknown,
    unknown,
    nextChange: next,
    label,
    weekly: weeklyTable(oh, now),
  };
}

// ── Editing hours as one row per day ──

export type DayRow = { open: boolean; from: string; to: string };
export const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/** Seven closed days, Monday first, with evening times ready to switch on. */
export const closedWeek = (): DayRow[] =>
  WEEKDAYS.map(() => ({ open: false, from: "18:00", to: "02:00" }));

/**
 * "Fr 18:00-02:00, Sa 12:00-24:00": the open days only (the rest are closed), or null when every
 * day is closed. A `to` at or before `from` runs past midnight. Joined with "," (an extra rule),
 * not ";", which would let Saturday's hours cut off Friday's after midnight.
 */
export function rowsToHours(rows: DayRow[]): string | null {
  const open = rows
    .map((r, i) =>
      r.open ? `${WEEKDAYS[i]} ${r.from}-${r.to === "00:00" ? "24:00" : r.to}` : null,
    )
    .filter((rule) => rule !== null);
  return open.length ? open.join(", ") : null;
}

const clock = (date: Date) =>
  `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

/**
 * The first opening each day (Monday first) in these hours, for the editor to start from. Days
 * with nothing (or hours the parser can't read) come back closed.
 */
export async function hoursToRows(hours: string | null | undefined): Promise<DayRow[]> {
  const rows = closedWeek();
  if (!hours) return rows;
  const OpeningHours = await loadParser();
  let oh: Hours;
  try {
    oh = new OpeningHours(hours, TORONTO, { locale: "en" } as never);
  } catch {
    return rows;
  }
  // A plain week with no holidays (8–14 January 2024, Monday to Sunday), in local time.
  const monday = new Date(2024, 0, 8);
  const intervals = oh.getOpenIntervals(addDays(monday, -1), addDays(monday, 8));
  for (let i = 0; i < 7; i++) {
    const dayStart = addDays(monday, i);
    const first = intervals.find(([from]) => from >= dayStart && from < addDays(dayStart, 1));
    if (first) rows[i] = { open: true, from: clock(first[0]), to: clock(first[1]) };
  }
  return rows;
}
