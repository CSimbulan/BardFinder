// Shows: the genres, how prices and times are shown, and the rules for events players create.
// Shared by the browser (to say what's wrong as you type) and the server (which has the final say).

import { z } from "zod";
import { containsBadWord } from "./name-filter";
import { addDays, torontoDay, torontoTime, TORONTO_TZ } from "./toronto-time";

/** The genres a show can have (the old app's list, in its order). */
export const EVENT_GENRES = [
  "rock",
  "pop",
  "jazz",
  "blues",
  "country",
  "electronic",
  "hip_hop",
  "reggae",
  "folk",
  "classical",
  "indie",
  "punk",
  "metal",
  "r&b",
  "alternative",
] as const;

/** Each genre's colour on pills and cards (cyan for anything else). */
export const GENRE_COLORS: Record<string, string> = {
  rock: "#ef4444",
  pop: "#ec4899",
  jazz: "#f59e0b",
  blues: "#3b82f6",
  country: "#84cc16",
  electronic: "#a855f7",
  hip_hop: "#f97316",
  reggae: "#22c55e",
  folk: "#78716c",
  indie: "#22d3ee",
  punk: "#e11d48",
  metal: "#6b7280",
  "r&b": "#8b5cf6",
  classical: "#0ea5e9",
  alternative: "#14b8a6",
};

export const genreColor = (genre: string | undefined) =>
  (genre && GENRE_COLORS[genre]) || "#22d3ee";

/** How many events one player can create in a Toronto day. */
export const EVENTS_PER_DAY = 5;
/** How far ahead an event can be. */
export const EVENT_DAYS_AHEAD = 365;
export const EVENT_TITLE_MAX = 80;
export const EVENT_ARTIST_MAX = 60;
export const EVENT_DESCRIPTION_MAX = 500;
export const EVENT_URL_MAX = 300;
export const EVENT_PRICE_MAX = 1000;

// ── Showing times and prices (always in Toronto's time, wherever the viewer is) ──

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TORONTO_TZ, ...options });
const timeFormat = formatter({ hour: "numeric", minute: "2-digit" });
const shortDayFormat = formatter({ weekday: "short", month: "short", day: "numeric" });
const longDayFormat = formatter({ weekday: "long", month: "long", day: "numeric" });
const clockFormat = formatter({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const asDate = (at: string | Date) => (at instanceof Date ? at : new Date(at));

/** "9:00 PM" */
export const showTime = (at: string | Date) => timeFormat.format(asDate(at));

/** "Wed Dec 9" (the old app's "EEE MMM d"); `comma` gives "Wed, Dec 9". */
export function showDay(at: string | Date, { comma = false } = {}) {
  const parts = shortDayFormat.formatToParts(asDate(at));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")}${comma ? "," : ""} ${part("month")} ${part("day")}`;
}

/** "Wednesday, December 9" */
export const showLongDay = (at: string | Date) => longDayFormat.format(asDate(at));

/** The Toronto date a show is on, "YYYY-MM-DD". */
export const showDate = (at: string | Date) => torontoDay(asDate(at));

/** A moment's Toronto clock time, "HH:MM" (24-hour), for time inputs. */
export const torontoClock = (at: string | Date) => clockFormat.format(asDate(at));

/** Whether a show charges for entry. Paid shows need a price and a ticket link. */
export const ADMISSIONS = ["FREE", "PAID"] as const;
export type Admission = (typeof ADMISSIONS)[number];

/** A saved show's admission, from its price (the form starts from it when editing). */
export const admissionOf = (cents: number | null | undefined): Admission =>
  cents && cents > 0 ? "PAID" : "FREE";

/** How long a show without an end time is taken to run, for check-ins. */
export const SHOW_HOURS_WITHOUT_END = 4;

/** When a show is on: from doors (or the start) to the end (or `hoursWithoutEnd` after the start). */
export function showWindow(
  show: { startsAt: Date; doorsAt?: Date | null; endsAt?: Date | null },
  hoursWithoutEnd = SHOW_HOURS_WITHOUT_END,
): { from: Date; to: Date } {
  const from = show.doorsAt ?? show.startsAt;
  const to = show.endsAt ?? new Date(show.startsAt.getTime() + hoursWithoutEnd * 3_600_000);
  return { from, to };
}

/** Whether a show is on at `now`. */
export const showIsOn = (
  show: { startsAt: Date; doorsAt?: Date | null; endsAt?: Date | null },
  now = new Date(),
) => {
  const { from, to } = showWindow(show);
  return now >= from && now < to;
};

/** Whether a price in cents is free (no price counts as free only when it's 0). */
export const isFree = (cents: number | null | undefined) => cents === 0;

/** "$20", "$12.50", or "" when there's no price. */
export function priceLabel(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  const dollars = cents / 100;
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
}

// ── Creating and editing ──

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

const text = (max: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(max, tooLong)
    .refine((value) => !containsBadWord(value), "Please keep it friendly");

const optionalTime = (message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .refine((value) => value === null || CLOCK.test(value), message);

/** What the Create Event and Edit Event forms send. */
export type EventInput = {
  venueId: string;
  title: string;
  artistName: string;
  /** "YYYY-MM-DD", Toronto */
  date: string;
  /** "HH:MM", 24-hour, Toronto */
  startTime: string;
  doorsTime?: string | null;
  endTime: string;
  genre: string;
  admission: Admission;
  /** Dollars; ignored (0) when admission is FREE. */
  price: number;
  ticketUrl?: string | null;
  description?: string | null;
};

/**
 * The event form's rules, in the form's order (so the first problem is the highest one). `today` is Toronto's date: shows can be today up to a year ahead.
 * Times are Toronto's; an end time earlier than the start means after midnight.
 */
export function eventInputSchema(today: string = torontoDay()) {
  const lastDay = addDays(today, EVENT_DAYS_AHEAD);
  return z
    .object({
      title: text(EVENT_TITLE_MAX, `Keep the event name to ${EVENT_TITLE_MAX} characters`).pipe(
        z.string().min(1, "Give the event a name"),
      ),
      artistName: text(EVENT_ARTIST_MAX, `Keep the artist to ${EVENT_ARTIST_MAX} characters`).pipe(
        z.string().min(1, "Say who's playing"),
      ),
      venueId: z.string().trim().min(1, "Pick a venue from the list"),
      date: z.iso
        .date("Pick a date")
        .refine((day) => day >= today, "Pick today or a later date")
        .refine((day) => day <= lastDay, "Pick a date within a year"),
      admission: z.enum(ADMISSIONS, "Say whether the show is free or paid"),
      price: z
        .number("Enter a price")
        .min(0, "The price can't be negative")
        .max(EVENT_PRICE_MAX, `Keep the price under $${EVENT_PRICE_MAX}`)
        .transform((dollars) => Math.round(dollars * 100)),
      doorsTime: optionalTime("Pick a doors time, or leave it empty").nullish(),
      startTime: z.string().trim().regex(CLOCK, "Pick a start time"),
      endTime: z.string().trim().regex(CLOCK, "Pick an end time"),
      genre: z.enum(EVENT_GENRES, "Pick a genre from the list"),
      ticketUrl: z
        .string()
        .trim()
        .max(EVENT_URL_MAX, "That ticket link is too long")
        .transform((value) => value || null)
        .refine(
          (value) => value === null || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(value),
          "Ticket links start with https://",
        )
        .nullish(),
      description: text(
        EVENT_DESCRIPTION_MAX,
        `Keep the description to ${EVENT_DESCRIPTION_MAX} characters`,
      )
        .transform((value) => value || null)
        .nullish(),
    })
    .refine((e) => !e.doorsTime || e.doorsTime <= e.startTime, {
      message: "Doors should open before the show starts",
      path: ["doorsTime"],
    })
    .refine((e) => e.admission === "FREE" || e.price > 0, {
      message: "Enter the ticket price, or make the show free",
      path: ["price"],
    })
    .refine((e) => e.admission === "FREE" || e.ticketUrl, {
      message: "Paid shows need a ticket link",
      path: ["ticketUrl"],
    })
    .transform(({ date, startTime, doorsTime, endTime, price, admission, ...rest }) => {
      const startsAt = torontoTime(date, startTime);
      const endsAt = torontoTime(endTime > startTime ? date : addDays(date, 1), endTime);
      return {
        ...rest,
        startsAt,
        doorsAt: doorsTime ? torontoTime(date, doorsTime) : null,
        endsAt,
        genres: [rest.genre],
        priceCents: admission === "FREE" ? 0 : price,
        ticketUrl: rest.ticketUrl ?? null,
        description: rest.description ?? null,
      };
    });
}

/** The first problem with an event form, or null when it's fine (for the page, before sending). */
export function eventInputError(input: EventInput, today?: string): string | null {
  const result = eventInputSchema(today).safeParse(input);
  return result.success ? null : (result.error.issues[0]?.message ?? "Check the form");
}
