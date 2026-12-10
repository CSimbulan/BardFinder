import { z } from "zod";
import { containsBadWord } from "./name-filter";
import { EVENT_GENRES } from "./events";
import { addDays, torontoDay, torontoTime } from "./toronto-time";

// Artist profiles and show lineups, shared by the browser (to check forms as you type) and the
// server (which has the final say). One profile per player; names aren't reserved, so each profile
// has its own page. Organisers invite artists to a show's lineup, or bands ask to join with the
// show's invite code and the organiser approves.

export const ARTIST_NAME_MAX = 60;
export const ARTIST_BIO_MAX = 500;
/** Bands on one show's lineup. */
export const LINEUP_MAX = 12;
/** Invites one organiser can send in a Toronto day. */
export const LINEUP_INVITES_PER_DAY = 30;
/** Requests to join lineups one artist can send in a Toronto day. */
export const LINEUP_REQUESTS_PER_DAY = 10;
/** Invite-code lookups one player can make in an hour (codes are short, so guessing is slow). */
export const INVITE_CODE_LOOKUPS_PER_HOUR = 30;
/** Results an artist search returns. */
export const ARTIST_SEARCH_MAX = 10;
export const SET_MINUTES_MIN = 5;
export const SET_MINUTES_MAX = 240;
/** Set times must fall from this long before the show starts... */
const SET_EARLIEST_H = 3;
/** ...to this long after. */
const SET_LATEST_H = 12;

export const ARTIST_GENRES = EVENT_GENRES;

/** The music links an artist profile can have, in the order the page shows them. */
export const ARTIST_LINKS = [
  { key: "spotify", label: "Spotify", hosts: ["open.spotify.com", "spotify.link"] },
  { key: "appleMusic", label: "Apple Music", hosts: ["music.apple.com"] },
  { key: "bandcamp", label: "Bandcamp", hosts: ["bandcamp.com"] },
  { key: "soundcloud", label: "SoundCloud", hosts: ["soundcloud.com", "on.soundcloud.com"] },
  { key: "instagram", label: "Instagram", hosts: ["instagram.com"] },
  { key: "website", label: "Website", hosts: [] },
] as const;

export type ArtistLinkKey = (typeof ARTIST_LINKS)[number]["key"];

/**
 * A typed music link as stored ("https://…"), or an error message. Each service's link must be on
 * its own site (any subdomain, for Bandcamp's "band.bandcamp.com"); an Instagram handle becomes its
 * link; the website can be any https page.
 */
export function artistLink(key: ArtistLinkKey, typed: string): { url: string } | { error: string } {
  const site = ARTIST_LINKS.find((l) => l.key === key)!;
  let text = typed.trim();
  if (key === "instagram" && /^@?[\w.]{1,30}$/.test(text)) {
    return { url: `https://www.instagram.com/${text.replace(/^@/, "")}` };
  }
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { error: `That ${site.label} link doesn't look right` };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const onSite =
    site.hosts.length === 0
      ? host.includes(".")
      : site.hosts.some((h) => host === h || host.endsWith(`.${h}`));
  if (!onSite || url.username || url.password || url.port) {
    return {
      error:
        site.hosts.length === 0
          ? "That website link doesn't look right"
          : `${site.label} links start with ${site.hosts[0]}/`,
    };
  }
  url.protocol = "https:";
  if (text.length > 300) return { error: `That ${site.label} link is too long` };
  return { url: url.toString() };
}

const text = (max: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(max, tooLong)
    .refine((value) => !containsBadWord(value), "Please keep it friendly");

const linkField = (key: ArtistLinkKey) =>
  z
    .string()
    .max(300, "That link is too long")
    .nullish()
    .transform((typed, ctx) => {
      if (!typed?.trim()) return null;
      const result = artistLink(key, typed);
      if ("error" in result) {
        ctx.addIssue({ code: "custom", message: result.error });
        return z.NEVER;
      }
      return result.url;
    });

export type ArtistProfileInput = {
  name: string;
  genre: string;
  bio?: string | null;
} & Partial<Record<ArtistLinkKey, string | null>>;

export const artistProfileSchema = z
  .object({
    name: text(ARTIST_NAME_MAX, `Keep the name to ${ARTIST_NAME_MAX} characters`).pipe(
      z.string().min(1, "Enter your artist or band name"),
    ),
    genre: z.enum(ARTIST_GENRES, "Pick a genre from the list"),
    bio: text(ARTIST_BIO_MAX, `Keep the bio to ${ARTIST_BIO_MAX} characters`)
      .nullish()
      .transform((value) => value || null),
    spotify: linkField("spotify"),
    appleMusic: linkField("appleMusic"),
    bandcamp: linkField("bandcamp"),
    soundcloud: linkField("soundcloud"),
    instagram: linkField("instagram"),
    website: linkField("website"),
  })
  .transform(({ name, genre, bio, ...links }) => ({
    name,
    genre,
    bio,
    links: Object.fromEntries(Object.entries(links).filter(([, url]) => url)) as Partial<
      Record<ArtistLinkKey, string>
    >,
  }));

/** An event invite code as typed ("abc 234", "abc-234") in the stored form ("ABC234"), or null. */
export function normaliseInviteCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code) ? code : null;
}

/**
 * A set's start as typed ("HH:MM") on the night of a show that starts at `showStart`. A time
 * earlier in the day than the window means after midnight ("01:00" for a 9 pm show). Returns an
 * error message when it's not that night.
 */
export function setStart(showStart: Date, clock: string): { at: Date } | { error: string } {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return { error: "Pick a set time" };
  const day = torontoDay(showStart);
  const earliest = showStart.getTime() - SET_EARLIEST_H * 3_600_000;
  const latest = showStart.getTime() + SET_LATEST_H * 3_600_000;
  let at = torontoTime(day, clock);
  if (at.getTime() < earliest) at = torontoTime(addDays(day, 1), clock);
  if (at.getTime() < earliest || at.getTime() > latest) {
    return { error: "Set times should be on the night of the show" };
  }
  return { at };
}

export const setMinutesSchema = z
  .number("Enter the set length in minutes")
  .int("Enter whole minutes")
  .min(SET_MINUTES_MIN, `Sets are at least ${SET_MINUTES_MIN} minutes`)
  .max(SET_MINUTES_MAX, `Keep sets under ${SET_MINUTES_MAX / 60} hours`);
