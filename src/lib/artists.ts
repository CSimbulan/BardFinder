import { z } from "zod";
import { EVENT_GENRES, showTime, showWindow } from "./events";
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
/** How often a show's organiser can send its bands the new lineup. */
export const LINEUP_NOTIFY_PER_DAY = 10;
/** Invite-code lookups one player can make in an hour (codes are short, so guessing is slow). */
export const INVITE_CODE_LOOKUPS_PER_HOUR = 30;
/** Results an artist search returns. */
export const ARTIST_SEARCH_MAX = 10;
export const SET_MINUTES_MIN = 5;
export const SET_MINUTES_MAX = 240;
/** For older shows with no end time: how long after the start sets may run. */
const SET_HOURS_WITHOUT_END = 12;

/** A show's times, as set times are checked against them. */
type ShowTimes = { startsAt: Date; doorsAt?: Date | null; endsAt?: Date | null };

/** When sets can run: from doors (or the start) to the end of the show. */
export const setWindow = (show: ShowTimes) => showWindow(show, SET_HOURS_WITHOUT_END);

/** "Sets run between 7:00 PM and 11:00 PM" */
export function setWindowText(show: ShowTimes) {
  const { from, to } = setWindow(show);
  return `Sets run between ${showTime(from)} and ${showTime(to)}`;
}

/** Whether a set starting at `at` for `minutes` fits inside the show. */
export function setFits(show: ShowTimes, at: Date, minutes: number | null | undefined) {
  const { from, to } = setWindow(show);
  return at >= from && at.getTime() + (minutes ?? 0) * 60_000 <= to.getTime();
}

export const ARTIST_GENRES = EVENT_GENRES;
/** The genre picker's "Other" choice: the artist types their own genre instead. */
export const OTHER_GENRE = "other";
/** How long a genre the artist types in can be. */
export const ARTIST_GENRE_MAX = 30;

/** Whether a stored genre is one of the listed ones (otherwise the artist typed it in). */
export const isListedGenre = (genre: string) =>
  (ARTIST_GENRES as readonly string[]).includes(genre);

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

const text = (max: number, tooLong: string) => z.string().trim().max(max, tooLong);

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
    // A listed genre, or the artist's own (typed in after picking "Other").
    genre: text(ARTIST_GENRE_MAX, `Keep the genre to ${ARTIST_GENRE_MAX} characters`).pipe(
      z.string().min(1, "Type your genre"),
    ),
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
 * A set's start as typed ("HH:MM"), lasting `minutes`, inside the show: from doors (or the start)
 * to the end. A time earlier in the day than doors means after midnight ("01:00" for a 9 pm
 * show). Returns an error message when the set doesn't fit.
 */
export function setStart(
  show: ShowTimes,
  clock: string,
  minutes?: number | null,
): { at: Date } | { error: string } {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return { error: "Pick a set time" };
  const { from } = setWindow(show);
  const day = torontoDay(from);
  let at = torontoTime(day, clock);
  if (at < from) at = torontoTime(addDays(day, 1), clock);
  if (!setFits(show, at, minutes)) {
    return { error: `${setWindowText(show)}. Pick a time that fits.` };
  }
  return { at };
}

export const setMinutesSchema = z
  .number("Enter the set length in minutes")
  .int("Enter whole minutes")
  .min(SET_MINUTES_MIN, `Sets are at least ${SET_MINUTES_MIN} minutes`)
  .max(SET_MINUTES_MAX, `Keep sets under ${SET_MINUTES_MAX / 60} hours`);
