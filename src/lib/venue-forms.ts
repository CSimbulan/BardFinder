// The rules for the venue forms (Add Venue, claims, Request to Play, open slots and applying to
// them), shared by the pages (to say what's wrong before sending) and the server (which decides).
import { z } from "zod";
import { EVENT_GENRES } from "./events";
import {
  accessSchema,
  type AccessKey,
  AGE_LIMITS,
  COVER_MAX,
  isOneOff,
  type LineupDay,
  lineupSchema,
  MAX_SHOW_DAYS,
  ONE_OFF_ADMISSIONS,
  RAIN_NOTE_MAX,
  DIRECTIONS_MAX,
  RAIN_PLANS,
} from "./one-offs";
import { addDays, torontoDay } from "./toronto-time";

/** The kinds of place Add Venue offers. `secure` ones need a social link and more confirmations. */
export const ADD_VENUE_TYPES = [
  { value: "bar", label: "🍺 Bar / Pub", desc: "A bar or pub with live music", secure: false },
  {
    value: "club",
    label: "🌃 Club / Nightclub",
    desc: "A nightclub or dance venue",
    secure: false,
  },
  {
    value: "concert_hall",
    label: "🏛️ Concert Hall",
    desc: "A dedicated performance space",
    secure: false,
  },
  {
    value: "restaurant",
    label: "🍽️ Restaurant",
    desc: "A restaurant with live music",
    secure: false,
  },
  { value: "cafe", label: "☕ Cafe", desc: "A cafe with performances", secure: false },
  {
    value: "outdoor_space",
    label: "🌳 Outdoor / Park",
    desc: "Parks, plazas, public squares",
    secure: false,
  },
  {
    value: "theater",
    label: "🎭 Theatre",
    desc: "A theatre or performing arts space",
    secure: false,
  },
  { value: "popup", label: "⚡ Pop-Up Event", desc: "Temporary or one-time space", secure: true },
  {
    value: "house_show",
    label: "🏠 House Show",
    desc: "Private home, backyard or warehouse",
    secure: true,
  },
  {
    value: "busker_spot",
    label: "🎸 Busker Spot",
    desc: "Street corner, subway, market",
    secure: false,
  },
] as const;

export type AddVenueType = (typeof ADD_VENUE_TYPES)[number]["value"];
const TYPE_VALUES = ADD_VENUE_TYPES.map((t) => t.value) as [AddVenueType, ...AddVenueType[]];

/** Whether a type needs the extra checks (a social link, 18+ and permission). */
export const isSecureType = (type: string) =>
  ADD_VENUE_TYPES.some((t) => t.value === type && t.secure);

/** Pop-ups and house shows ask for the day and size: they're posted as shows (see one-offs). */
export const hasEventDate = (type: string) => isOneOff(type);

/** Toronto, roughly: pins outside this box are refused (BardFinder is Toronto only). */
export const TORONTO_BOUNDS = { south: 43.4, north: 44.0, west: -79.8, east: -79.0 };

/**
 * House shows go on the map at the neighbourhood, not the house: coordinates rounded to 2
 * decimal places (about 1 km).
 */
export const neighbourhoodPin = (value: number) => Math.round(value * 100) / 100;

export const VENUE_SUBMISSIONS_PER_DAY = 3;
export const CLAIMS_PER_DAY = 3;
export const PLAY_REQUESTS_PER_DAY = 5;
export const SLOT_APPLICATIONS_PER_DAY = 10;
export const SLOTS_PER_DAY = 10;

/** How someone claiming a venue is connected to it (saved as the value). */
export const CLAIM_ROLES = [
  { value: "owner", label: "I own it" },
  { value: "manager", label: "I run or manage it" },
  { value: "booker", label: "I book the music" },
  { value: "staff", label: "I work there" },
] as const;

/** "I own it" for "owner" (or the value itself when it's an old one). */
export const claimRoleLabel = (role: string) =>
  CLAIM_ROLES.find((r) => r.value === role)?.label ?? role;

/** How far ahead a preferred date or open slot can be. */
const DAYS_AHEAD = 365;

const text = (max: number, tooLong: string) => z.string().trim().max(max, tooLong);

const required = (max: number, label: string, missing: string) =>
  text(max, `Keep ${label} to ${max} characters`).pipe(z.string().min(1, missing));

const optional = (max: number, label: string) =>
  text(max, `Keep ${label} to ${max} characters`)
    .transform((value) => value || null)
    .nullish()
    .transform((value) => value ?? null);

/** An optional http(s) link. */
const link = (label: string) =>
  z
    .string()
    .trim()
    .max(300, `That ${label} link is too long`)
    .transform((value) => value || null)
    .refine(
      (value) => value === null || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(value),
      `${label[0]!.toUpperCase()}${label.slice(1)} links start with https://`,
    )
    .nullish()
    .transform((value) => value ?? null);

/** An optional Instagram handle or link, kept as "@handle". */
const instagram = z
  .string()
  .trim()
  .max(100, "That Instagram is too long")
  .transform((value) => {
    if (!value) return null;
    const fromLink = value.match(/instagram\.com\/([\w.]{1,30})/i)?.[1];
    return `@${(fromLink ?? value).replace(/^@/, "")}`;
  })
  .refine((value) => value === null || /^@[\w.]{1,30}$/.test(value), "Enter an Instagram @handle")
  .nullish()
  .transform((value) => value ?? null);

/** An optional Toronto date from today up to a year ahead. */
const futureDay = (today: string, label: string) =>
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), `Pick ${label}`)
    .refine((value) => value === null || value >= today, `Pick today or a later date`)
    .refine(
      (value) => value === null || value <= addDays(today, DAYS_AHEAD),
      "Pick a date within a year",
    )
    .nullish()
    .transform((value) => value ?? null);

// ── Add Venue ──

export type VenueSubmissionInput = {
  venueType: string;
  name: string;
  description: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  eventDate?: string | null;
  capacity?: number | null;
  phone?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  socialLink?: string | null;
  confirmAccurate: boolean;
  confirmAdult: boolean;
  confirmPermission: boolean;
  /** Pop-ups and house shows, posted as shows. */
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  genre?: string | null;
  admission?: string | null;
  /** Dollars, for a cover charge. */
  cover?: number | null;
  ageLimit?: string | null;
  lineup?: LineupDay[] | null;
  rainPlan?: string | null;
  rainNote?: string | null;
  access?: { [K in AccessKey | "note"]?: string | null } | null;
  reuseVenueId?: string | null;
  directions?: string | null;
  confirmHouseRules?: boolean | null;
};

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const clock = (message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .refine((value) => value === null || CLOCK.test(value), message)
    .nullish()
    .transform((value) => value ?? null);
const pick = <T extends readonly { value: string }[]>(options: T, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .refine((value) => value === null || options.some((o) => o.value === value), message)
    .nullish()
    .transform((value) => value ?? null);

/** The Details step's rules, in the form's order. */
export function venueDetailsSchema(today: string = torontoDay()) {
  return z
    .object({
      venueType: z.enum(TYPE_VALUES, "Pick what kind of space it is"),
      name: required(60, "the name", "Enter the name"),
      description: required(500, "the description", "Add a short description"),
      address: required(120, "the address", "Enter the address"),
      latitude: z
        .number("Pin the location on the map")
        .min(TORONTO_BOUNDS.south, "BardFinder only covers Toronto for now")
        .max(TORONTO_BOUNDS.north, "BardFinder only covers Toronto for now"),
      longitude: z
        .number("Pin the location on the map")
        .min(TORONTO_BOUNDS.west, "BardFinder only covers Toronto for now")
        .max(TORONTO_BOUNDS.east, "BardFinder only covers Toronto for now"),
      eventDate: futureDay(today, "the event date"),
      capacity: z
        .number()
        .int("Enter the capacity as a whole number")
        .min(1, "Enter a capacity of at least 1")
        .max(100_000, "That capacity is too big")
        .nullish()
        .transform((value) => value ?? null),
      phone: optional(30, "the phone number"),
      website: link("website"),
      instagram,
      facebook: link("Facebook"),
      // Pop-ups and house shows: the show itself.
      endDate: futureDay(today, "the last day"),
      startTime: clock("Pick a start time"),
      endTime: clock("Pick an end time"),
      genre: z
        .string()
        .trim()
        .transform((value) => value || null)
        .refine(
          (value) => value === null || (EVENT_GENRES as readonly string[]).includes(value),
          "Pick a genre from the list",
        )
        .nullish()
        .transform((value) => value ?? null),
      admission: pick(ONE_OFF_ADMISSIONS, "Pick free, pay what you can, or a cover charge"),
      cover: z
        .number("Enter the cover charge")
        .min(0, "The cover can't be negative")
        .max(COVER_MAX, `Keep the cover under ${COVER_MAX}`)
        .nullish()
        .transform((value) => value ?? null),
      ageLimit: pick(AGE_LIMITS, "Pick all ages or 19+"),
      lineup: lineupSchema,
      rainPlan: pick(RAIN_PLANS, "Pick a rain plan"),
      rainNote: optional(RAIN_NOTE_MAX, "the rain plan note"),
      directions: optional(DIRECTIONS_MAX, "the directions"),
      access: accessSchema,
      reuseVenueId: z
        .string()
        .trim()
        .max(100)
        .transform((value) => value || null)
        .nullish()
        .transform((value) => value ?? null),
    })
    .refine((v) => !hasEventDate(v.venueType) || v.eventDate !== null, {
      message: "Pick the event date",
      path: ["eventDate"],
    })
    .refine((v) => !v.endDate || !v.eventDate || v.endDate >= v.eventDate, {
      message: "The last day can't be before the first",
      path: ["endDate"],
    })
    .refine(
      (v) => !v.endDate || !v.eventDate || v.endDate <= addDays(v.eventDate, MAX_SHOW_DAYS - 1),
      { message: `A show can run at most ${MAX_SHOW_DAYS} days`, path: ["endDate"] },
    )
    .refine((v) => !isOneOff(v.venueType) || v.startTime !== null, {
      message: "Pick a start time",
      path: ["startTime"],
    })
    .refine((v) => !isOneOff(v.venueType) || v.endTime !== null, {
      message: "Pick an end time",
      path: ["endTime"],
    })
    .refine((v) => !isOneOff(v.venueType) || v.genre !== null, {
      message: "Pick a genre",
      path: ["genre"],
    })
    .refine((v) => !isOneOff(v.venueType) || v.admission !== null, {
      message: "Say whether it's free, pay what you can, or has a cover",
      path: ["admission"],
    })
    .refine((v) => v.admission !== "COVER" || (v.cover !== null && v.cover > 0), {
      message: "Enter the cover charge",
      path: ["cover"],
    })
    .refine((v) => !isOneOff(v.venueType) || v.ageLimit !== null, {
      message: "Pick all ages or 19+",
      path: ["ageLimit"],
    })
    .refine((v) => v.venueType !== "house_show" || v.directions !== null, {
      message: "Add the exact address: only people going see it",
      path: ["directions"],
    })
    .refine((v) => v.rainPlan !== "INDOORS" || v.rainNote !== null, {
      message: "Say where it moves indoors",
      path: ["rainNote"],
    });
}

/** Every rule for a submission: the details, then the Verify step. */
export function venueSubmissionSchema(today: string = torontoDay()) {
  return z
    .object({
      details: venueDetailsSchema(today),
      socialLink: link("social media"),
      confirmAccurate: z.literal(true, "Confirm the information is accurate"),
      confirmAdult: z.boolean(),
      confirmPermission: z.boolean(),
      confirmHouseRules: z.boolean().nullish(),
    })
    .refine((v) => !isSecureType(v.details.venueType) || v.socialLink !== null, {
      message: "Add a social media or event link",
      path: ["socialLink"],
    })
    .refine((v) => !isSecureType(v.details.venueType) || (v.confirmAdult && v.confirmPermission), {
      message: "Confirm each statement to submit",
      path: ["confirmAdult"],
    })
    .refine((v) => !isOneOff(v.details.venueType) || v.confirmHouseRules === true, {
      message: "Tick each line of the host checklist",
      path: ["confirmHouseRules"],
    });
}

/** The submission form's shape for the schema: the details nested, the rest beside them. */
export const submissionParts = ({
  socialLink,
  confirmAccurate,
  confirmAdult,
  confirmPermission,
  confirmHouseRules,
  ...details
}: VenueSubmissionInput) => ({
  details,
  socialLink,
  confirmAccurate,
  confirmAdult,
  confirmPermission,
  confirmHouseRules,
});

/** A form problem: its words, and the field it's about (the last name in its path), if any. */
export type Problem = { message: string; field: string | null };

/** The first problem a schema finds, with the field it's about, or null. */
export function firstIssue(schema: z.ZodType, value: unknown): Problem | null {
  const result = schema.safeParse(value);
  if (result.success) return null;
  const issue = result.error.issues[0];
  const field = issue?.path.findLast((part) => typeof part === "string");
  return { message: issue?.message ?? "Check the form", field: field ?? null };
}

/** The first problem with the Details step, or null. */
export function venueDetailsError(input: VenueSubmissionInput, today?: string): Problem | null {
  return firstIssue(venueDetailsSchema(today), input);
}

// ── Claims ──

export type VenueClaimInput = {
  contactName: string;
  contactEmail: string;
  contactPhone?: string | null;
  role: string;
};

export const venueClaimSchema = z.object({
  contactName: required(60, "your name", "Enter your name"),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter the email we can reach you at").max(254, "That email is too long")),
  contactPhone: optional(30, "the phone number"),
  role: z.enum(
    CLAIM_ROLES.map((r) => r.value) as [string, ...string[]],
    "Say how you're connected to the venue",
  ),
});

// ── Request to Play and applying for open slots ──

/** The genres a request can name: the event genres and "other". */
export const REQUEST_GENRES = [...EVENT_GENRES, "other"] as const;

export type PlayRequestInput = {
  artistName: string;
  genre?: string | null;
  spotifyUrl?: string | null;
  instagram?: string | null;
  message?: string | null;
  preferredDate?: string | null;
};

export function playRequestSchema(today: string = torontoDay()) {
  return z.object({
    artistName: required(60, "the name", "Enter your stage or band name"),
    genre: z
      .enum(REQUEST_GENRES, "Pick a genre from the list")
      .nullish()
      .or(z.literal("").transform(() => null))
      .transform((value) => value ?? null),
    spotifyUrl: link("Spotify"),
    instagram,
    message: optional(500, "the message"),
    preferredDate: futureDay(today, "a date"),
  });
}

export type SlotApplicationInput = {
  artistName: string;
  spotifyUrl?: string | null;
  instagram?: string | null;
  message?: string | null;
};

export const slotApplicationSchema = z.object({
  artistName: required(60, "the name", "Enter your stage or band name"),
  spotifyUrl: link("Spotify"),
  instagram,
  message: optional(500, "the message"),
});

// ── Open slots ──

export type OpenSlotInput = {
  title: string;
  date: string;
  pay?: string | null;
  description?: string | null;
  genres?: string[] | null;
};

export function openSlotSchema(today: string = torontoDay()) {
  return z.object({
    title: required(80, "the title", "Give the slot a title"),
    date: z
      .string()
      .trim()
      .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), "Pick the date")
      .refine((value) => value >= today, "Pick today or a later date")
      .refine((value) => value <= addDays(today, DAYS_AHEAD), "Pick a date within a year"),
    pay: optional(60, "the pay"),
    description: optional(500, "the details"),
    genres: z
      .array(z.enum(EVENT_GENRES, "Pick genres from the list"))
      .max(3, "Pick up to 3 genres")
      .nullish()
      .transform((value) => value ?? []),
  });
}

/** The first problem with a form, or null (for the pages, before sending). */
export function firstProblem(schema: z.ZodType, value: unknown): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Check the form");
}

/** How often the venue dashboard and admin page check for new requests while they're in view. */
export const REQUESTS_POLL_MS = 30_000;

/** An open slot's pay as shown: a bare amount ("150", "150.50") gets a "$"; words stay as typed. */
export const payText = (pay: string) =>
  /^\d+(\.\d{1,2})?$/.test(pay.trim()) ? `$${pay.trim()}` : pay;
