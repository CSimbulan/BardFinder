// Ticketmaster's Discovery API (https://developer.ticketmaster.com): fetching Toronto music events
// and turning them into BardFinder's shape. No database here; import.ts saves the result.
//
// Their terms (read 2026-12-09) allow storing event content only "for reasonable periods in
// order to provide the service", ask for removal within 24 hours when an owner requests it (an
// admin's Hide does that), and forbid deriving revenue from the API. So the import is off in
// production until that's been decided (see README.md, "Event import").
import { EVENT_ARTIST_MAX, EVENT_GENRES, EVENT_TITLE_MAX } from "../../lib/events";
import { torontoTime } from "../../lib/toronto-time";

export const TICKETMASTER_EVENTS_URL = "https://app.ticketmaster.com/discovery/v2/events.json";
/** How far ahead the import looks. */
export const IMPORT_DAYS_AHEAD = 60;
/** Ticketmaster returns at most the first 1,000 results of a search (size × page < 1000). */
const MAX_RESULTS = 1000;
const PAGE_SIZE = 200;

// ---------------------------------------------------------------- Their shapes (the parts we use)

export type TmVenue = {
  id: string;
  name?: string;
  location?: { latitude?: string; longitude?: string };
  address?: { line1?: string };
  city?: { name?: string };
};

export type TmEvent = {
  id: string;
  name: string;
  url?: string;
  dates?: {
    start?: {
      localDate?: string;
      localTime?: string;
      dateTime?: string;
      dateTBD?: boolean;
      dateTBA?: boolean;
      timeTBA?: boolean;
      noSpecificTime?: boolean;
    };
    timezone?: string;
    status?: { code?: string };
  };
  classifications?: { genre?: { name?: string }; subGenre?: { name?: string } }[];
  priceRanges?: { currency?: string; min?: number; max?: number }[];
  images?: { url: string; ratio?: string; width?: number; fallback?: boolean }[];
  _embedded?: { venues?: TmVenue[]; attractions?: { name?: string }[] };
};

type TmPage = {
  _embedded?: { events?: TmEvent[] };
  page?: { totalElements?: number; totalPages?: number; number?: number };
};

/** What `--out` saves and `--from` (and dev:local) reads. */
export type SavedTicketmaster = { fetchedAt: string; events: TmEvent[] };

// ---------------------------------------------------------------- BardFinder's shape

export type ImportedVenue = {
  /** Ticketmaster's venue id. */
  externalId: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string | null;
};

export type ImportedEvent = {
  externalId: string;
  title: string;
  artistName: string;
  startsAt: Date;
  genres: string[];
  priceMinCents: number | null;
  priceMaxCents: number | null;
  ticketUrl: string | null;
  imageUrl: string | null;
  status: "ACTIVE" | "CANCELLED";
  venue: ImportedVenue;
};

export type Mapped = { event: ImportedEvent } | { skipped: string };

const clip = (text: string, max: number) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};

/** Ticketmaster genre and sub-genre names → BardFinder genres, most specific first. */
const GENRE_WORDS: [RegExp, (typeof EVENT_GENRES)[number]][] = [
  [/hip[- ]?hop|rap/, "hip_hop"],
  [/r&b|rhythm and blues|soul/, "r&b"],
  [/electronic|dance|edm|techno|house/, "electronic"],
  [/alternative/, "alternative"],
  [/indie/, "indie"],
  [/punk/, "punk"],
  [/metal/, "metal"],
  [/reggae/, "reggae"],
  [/blues/, "blues"],
  [/jazz/, "jazz"],
  [/country/, "country"],
  [/folk/, "folk"],
  [/classical|orchestra|opera|symphon/, "classical"],
  [/pop/, "pop"],
  [/rock/, "rock"],
];

export function genresFor(event: TmEvent): string[] {
  const names = (event.classifications ?? [])
    .flatMap((c) => [c.subGenre?.name, c.genre?.name])
    .filter((n): n is string => !!n && !/^(undefined|other)$/i.test(n))
    .map((n) => n.toLowerCase());
  const found: string[] = [];
  for (const name of names) {
    for (const [pattern, genre] of GENRE_WORDS) {
      if (pattern.test(name) && !found.includes(genre)) found.push(genre);
    }
  }
  return found.slice(0, 3);
}

/** The price range in Canadian cents; null when not listed or not in CAD. */
export function pricesFor(event: TmEvent): { min: number | null; max: number | null } {
  const cad = (event.priceRanges ?? []).filter(
    (p) => p.currency === "CAD" && Number.isFinite(p.min) && Number.isFinite(p.max),
  );
  if (!cad.length) return { min: null, max: null };
  const cents = (dollars: number) => Math.round(dollars * 100);
  const min = cents(Math.min(...cad.map((p) => p.min!)));
  const max = cents(Math.max(...cad.map((p) => p.max!)));
  // A $0 minimum on a paid show isn't a free ticket (the app shows 0 as Free): call it unknown.
  return { min: min === 0 && max > 0 ? null : min, max };
}

/** A wide picture, not too big: 16:9, at most 1,200 px across. */
export function imageFor(event: TmEvent): string | null {
  const images = (event.images ?? []).filter((i) => !i.fallback && /^https:\/\//.test(i.url));
  const wide = images
    .filter((i) => i.ratio === "16_9" && (i.width ?? 0) <= 1200)
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  return (wide[0] ?? images[0])?.url ?? null;
}

/** When it starts: the exact time Ticketmaster gives, or its Toronto date and time. */
function startOf(event: TmEvent): Date | null {
  const start = event.dates?.start;
  if (!start || start.dateTBD || start.dateTBA || start.timeTBA || start.noSpecificTime) {
    return null;
  }
  if (start.dateTime) {
    const at = new Date(start.dateTime);
    return Number.isNaN(at.getTime()) ? null : at;
  }
  if (start.localDate && start.localTime) {
    const tz = event.dates?.timezone;
    if (tz && tz !== "America/Toronto") return null;
    return torontoTime(start.localDate, start.localTime.slice(0, 5));
  }
  return null;
}

function venueOf(event: TmEvent): ImportedVenue | null {
  const v = event._embedded?.venues?.[0];
  const latitude = Number(v?.location?.latitude);
  const longitude = Number(v?.location?.longitude);
  if (!v?.id || !v.name?.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || (latitude === 0 && longitude === 0)) {
    return null;
  }
  return {
    externalId: v.id,
    name: clip(v.name, 120),
    latitude,
    longitude,
    address: v.address?.line1?.trim() || null,
  };
}

/** One Ticketmaster event in BardFinder's shape, or why it's left out. */
export function mapTicketmasterEvent(event: TmEvent): Mapped {
  if (!event.id || !event.name?.trim()) return { skipped: "no id or name" };
  const startsAt = startOf(event);
  if (!startsAt) return { skipped: "no date or time yet" };
  const venue = venueOf(event);
  if (!venue) return { skipped: "venue has no location" };
  const code = event.dates?.status?.code;
  const { min, max } = pricesFor(event);
  const headliner = event._embedded?.attractions?.find((a) => a.name?.trim())?.name;
  return {
    event: {
      externalId: event.id,
      title: clip(event.name, EVENT_TITLE_MAX),
      artistName: clip(headliner ?? event.name, EVENT_ARTIST_MAX),
      startsAt,
      genres: genresFor(event),
      priceMinCents: min,
      priceMaxCents: max,
      ticketUrl: event.url && /^https:\/\//.test(event.url) ? event.url : null,
      imageUrl: imageFor(event),
      // Postponed shows have no new date yet: treat them as cancelled until Ticketmaster lists
      // them again with one (then the next import makes them active).
      status:
        code === "canceled" || code === "cancelled" || code === "postponed"
          ? "CANCELLED"
          : "ACTIVE",
      venue,
    },
  };
}

// ---------------------------------------------------------------- Fetching

/** Their date format: whole seconds, UTC, e.g. 2026-12-09T05:00:00Z. */
const tmTime = (at: Date) => at.toISOString().replace(/\.\d{3}Z$/, "Z");

export function searchUrl(apiKey: string, from: Date, to: Date, page: number): string {
  const params = new URLSearchParams({
    apikey: apiKey,
    city: "Toronto",
    countryCode: "CA",
    classificationName: "music",
    startDateTime: tmTime(from),
    endDateTime: tmTime(to),
    size: String(PAGE_SIZE),
    page: String(page),
    sort: "date,asc",
  });
  return `${TICKETMASTER_EVENTS_URL}?${params}`;
}

export class TicketmasterError extends Error {}

type FetchOptions = {
  apiKey: string;
  from: Date;
  days?: number;
  fetchImpl?: typeof fetch;
  /** Pause between requests: their free keys allow a few a second. */
  pauseMs?: number;
  log?: (line: string) => void;
};

/**
 * Every Toronto music event from `from` for `days` days. Searches a week at a time, and splits a
 * window in half when it has more results than Ticketmaster will page through.
 */
export async function fetchTicketmasterEvents({
  apiKey,
  from,
  days = IMPORT_DAYS_AHEAD,
  fetchImpl = fetch,
  pauseMs = 600,
  log = () => {},
}: FetchOptions): Promise<TmEvent[]> {
  const pause = () => new Promise((r) => setTimeout(r, pauseMs));
  let requests = 0;

  async function getPage(start: Date, end: Date, page: number): Promise<TmPage> {
    for (let attempt = 1; ; attempt++) {
      if (requests++ > 0) await pause();
      const res = await fetchImpl(searchUrl(apiKey, start, end, page), {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) return (await res.json()) as TmPage;
      if (res.status === 401 || res.status === 403) {
        throw new TicketmasterError(
          `Ticketmaster refused the API key (HTTP ${res.status}). Check TICKETMASTER_API_KEY.`,
        );
      }
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        log(`Ticketmaster is busy (HTTP ${res.status}); waiting before trying again.`);
        await new Promise((r) => setTimeout(r, pauseMs * 10 * attempt));
        continue;
      }
      throw new TicketmasterError(`Ticketmaster returned HTTP ${res.status}`);
    }
  }

  async function searchWindow(start: Date, end: Date): Promise<TmEvent[]> {
    const first = await getPage(start, end, 0);
    const total = first.page?.totalElements ?? 0;
    const span = end.getTime() - start.getTime();
    if (total >= MAX_RESULTS && span > 6 * 3600_000) {
      const middle = new Date(start.getTime() + Math.floor(span / 2 / 1000) * 1000);
      return [...(await searchWindow(start, middle)), ...(await searchWindow(middle, end))];
    }
    const events = [...(first._embedded?.events ?? [])];
    const pages = Math.min(first.page?.totalPages ?? 1, Math.ceil(MAX_RESULTS / PAGE_SIZE));
    for (let page = 1; page < pages; page++) {
      events.push(...((await getPage(start, end, page))._embedded?.events ?? []));
    }
    log(`  ${tmTime(start).slice(0, 10)} to ${tmTime(end).slice(0, 10)}: ${events.length} events`);
    return events;
  }

  const all: TmEvent[] = [];
  const end = new Date(from.getTime() + days * 86_400_000);
  for (let start = from; start < end;) {
    const next = new Date(Math.min(start.getTime() + 7 * 86_400_000, end.getTime()));
    all.push(...(await searchWindow(start, next)));
    start = next;
  }
  // A search's windows can share an event at their edge.
  const seen = new Set<string>();
  return all.filter((e) => !seen.has(e.id) && seen.add(e.id));
}
