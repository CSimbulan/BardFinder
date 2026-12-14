// One-off shows: pop-ups and house shows, posted from Add Venue as shows rather than venues.
// Approved, each day becomes a show at a spot that only stays on the map while it has shows
// coming up. The words and rules here are shared by the form, the show page and the server.
import { z } from "zod";
import { addDays } from "./toronto-time";

/** The kinds of place that are posted as one-off shows. */
export const ONE_OFF_TYPES = ["popup", "house_show"] as const;
export const isOneOff = (type: string | null | undefined) =>
  (ONE_OFF_TYPES as readonly string[]).includes(type ?? "");

/** The longest a one-off show runs: a weekend, a week-long festival. */
export const MAX_SHOW_DAYS = 7;

/**
 * Why nobody makes a show at a pop-up or house show: it's one event, and its host's posted days
 * are its shows, at the one-off's price. Bands get on through the host's lineup.
 */
export const ONE_OFF_HOST_ONLY =
  "Pop-ups and house shows are one-off events: only their host puts on the show there. Ask the host to add you to the lineup.";

/** New hosts can have this many shows waiting for a check at once. */
export const PENDING_ONE_OFFS_MAX = 2;

/** The bands-playing note for one day. */
export const LINEUP_DAY_MAX = 300;
export const RAIN_NOTE_MAX = 200;
export const DIRECTIONS_MAX = 200;
export const ACCESS_NOTE_MAX = 300;
/** The most a cover charge can be, in dollars. */
export const COVER_MAX = 500;

export const ONE_OFF_ADMISSIONS = [
  { value: "FREE", label: "Free" },
  { value: "PWYC", label: "Pay what you can" },
  { value: "COVER", label: "Cover charge" },
] as const;
export type OneOffAdmission = (typeof ONE_OFF_ADMISSIONS)[number]["value"];

export const AGE_LIMITS = [
  { value: "ALL_AGES", label: "All ages" },
  { value: "AGE_19", label: "19+" },
] as const;
export type AgeLimit = (typeof AGE_LIMITS)[number]["value"];

export const RAIN_PLANS = [
  { value: "RAIN_OR_SHINE", label: "Rain or shine", desc: "We play no matter what" },
  { value: "INDOORS", label: "Moves indoors", desc: "Say where it moves to" },
  { value: "RESCHEDULED", label: "Rescheduled", desc: "Give the new date, or say it's to come" },
  { value: "CANCELLED", label: "Cancelled", desc: "The show is off if it rains" },
] as const;
export type RainPlan = (typeof RAIN_PLANS)[number]["value"];

export const ACCESS_ITEMS = [
  { key: "stepFree", label: "Step-free entrance" },
  { key: "washroom", label: "Washroom" },
  { key: "seating", label: "Seating" },
  { key: "quiet", label: "Quiet space" },
] as const;
export type AccessKey = (typeof ACCESS_ITEMS)[number]["key"];

export const ACCESS_ANSWERS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Not sure" },
] as const;
export type AccessAnswer = (typeof ACCESS_ANSWERS)[number]["value"];

/** What getting in is like. An item left out wasn't answered. */
export type Access = Partial<Record<AccessKey, AccessAnswer>> & { note?: string | null };

/** Who's playing one day of a one-off show. */
export type LineupDay = { day: string; bands: string };

/** Every day from `first` to `last` (or just `first`), as "YYYY-MM-DD". */
export function showDays(first: string, last?: string | null): string[] {
  const days = [first];
  if (!last || last <= first) return days;
  while (days.length < MAX_SHOW_DAYS && days.at(-1)! < last) days.push(addDays(days.at(-1)!, 1));
  return days;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Fri" for "2026-12-18". */
export const weekday = (day: string) => WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]!;

/** "Fri Dec 18" for "2026-12-18". */
export function dayLabel(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Fri–Sun · 3 days", or null for a single day. */
export function seriesLabel(days: string[]): string | null {
  if (days.length < 2) return null;
  return `${weekday(days[0]!)}–${weekday(days.at(-1)!)} · ${days.length} days`;
}

/** The price as people read it: "Free", "Pay what you can", "$10 cover", or "" when unknown. */
export function priceText(show: {
  pwyc?: boolean | null;
  priceMinCents?: number | null;
  oneOff?: boolean;
}): string {
  if (show.pwyc) return "Pay what you can";
  const cents = show.priceMinCents;
  if (cents === null || cents === undefined) return "";
  if (cents === 0) return "Free";
  const dollars = cents / 100;
  const amount = `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
  return show.oneOff ? `${amount} cover` : amount;
}

/** "All ages", "19+", or null. */
export const ageText = (limit: string | null | undefined) =>
  AGE_LIMITS.find((a) => a.value === limit)?.label ?? null;

/** The rain plan as a line on the show: "☀️ Rain or shine", "🏠 Moves indoors if it rains"… */
export function rainText(plan: string | null | undefined): string | null {
  switch (plan) {
    case "RAIN_OR_SHINE":
      return "☀️ Rain or shine";
    case "INDOORS":
      return "🏠 Moves indoors if it rains";
    case "RESCHEDULED":
      return "📅 Moves to another day if it rains";
    case "CANCELLED":
      return "🌧️ Off if it rains";
    default:
      return null;
  }
}

/** Access as saved: only the answered items, and a trimmed note. Null when nothing was said. */
export function cleanAccess(access: Access | null | undefined): Access | null {
  if (!access) return null;
  const out: Access = {};
  for (const { key } of ACCESS_ITEMS) {
    const answer = access[key];
    if (answer && ACCESS_ANSWERS.some((a) => a.value === answer)) out[key] = answer;
  }
  const note = access.note?.trim().slice(0, ACCESS_NOTE_MAX);
  if (note) out.note = note;
  return Object.keys(out).length ? out : null;
}

/** Reads a saved access value (JSON) safely. */
export function parseAccess(value: unknown): Access | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return cleanAccess(value as Access);
}

export const accessSchema = z
  .object({
    stepFree: z.enum(["yes", "no", "unsure"]).nullish(),
    washroom: z.enum(["yes", "no", "unsure"]).nullish(),
    seating: z.enum(["yes", "no", "unsure"]).nullish(),
    quiet: z.enum(["yes", "no", "unsure"]).nullish(),
    note: z
      .string()
      .trim()
      .max(ACCESS_NOTE_MAX, `Keep the access note to ${ACCESS_NOTE_MAX} characters`)
      .nullish(),
  })
  .nullish()
  .transform((value) => cleanAccess(value as Access | null | undefined));

export const lineupSchema = z
  .array(
    z.object({
      day: z.iso.date(),
      bands: z
        .string()
        .trim()
        .max(LINEUP_DAY_MAX, `Keep each day's lineup to ${LINEUP_DAY_MAX} characters`),
    }),
  )
  .max(MAX_SHOW_DAYS)
  .nullish()
  .transform((days) => (days ?? []).filter((d) => d.bands));

/** Reads a saved lineup (JSON) safely. */
export function parseLineup(value: unknown): LineupDay[] {
  const result = lineupSchema.safeParse(value);
  return result.success ? result.data : [];
}

/** Who plays on `day`, one band each, in the order the host typed them. */
export function bandListOn(lineup: LineupDay[], day: string): string[] {
  const bands = lineup.find((d) => d.day === day)?.bands;
  if (!bands) return [];
  return dedupeBands(bands.split(/\n|,/)).slice(0, BANDS_MAX);
}

/** The most bands a show's list holds, and the longest a band's name can be. */
export const BANDS_MAX = 20;
export const BAND_NAME_MAX = 80;

const sameBand = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Trimmed, blanks dropped, each band once (the first spelling wins). */
function dedupeBands(names: string[]): string[] {
  const kept: string[] = [];
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name && !kept.some((k) => sameBand(k, name))) kept.push(name);
  }
  return kept;
}

/** A show's typed band list, as the host saves it (the poster's Edit Bands, or Edit Event). */
export const bandsSchema = z
  .array(
    z.string().trim().max(BAND_NAME_MAX, `Keep each band's name to ${BAND_NAME_MAX} characters`),
  )
  .transform(dedupeBands)
  .pipe(z.array(z.string()).max(BANDS_MAX, `A show can list up to ${BANDS_MAX} bands`));

/**
 * Everyone on the night, in order: the bands confirmed through the app's lineup (running order),
 * then the names the host typed that aren't already there.
 */
export function showBands(lineupNames: string[], typed: string[]): string[] {
  return dedupeBands([...lineupNames, ...typed]);
}
