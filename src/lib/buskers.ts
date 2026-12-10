// Busker pins: the rules the map's form and the server share. A busker puts themselves on the map
// for 1-4 hours; anyone can drop a pin on a busker they see, which lasts an hour. Spotting near a
// live pin adds to it instead of making another.

import { z } from "zod";
import { GPS_MAX_ACCURACY_M } from "./check-ins";
import { TORONTO_BOUNDS, REQUEST_GENRES } from "./venue-forms";

/** How long a busker can put themselves on the map for. */
export const PERFORMING_HOURS = [1, 2, 3, 4] as const;
/** How long a spotted pin lasts, and how long each new sighting keeps a pin up for. */
export const SPOTTED_MINUTES = 60;
/** A spot this close to a live pin adds to that pin instead of making a new one. */
export const SAME_BUSKER_M = 50;
/** A busker this close to a venue is inside it, and should check in there instead. */
export const INSIDE_VENUE_M = 20;
/** Daily limits per player (Toronto days). */
export const PERFORMING_POSTS_PER_DAY = 5;
export const SPOTS_PER_DAY = 10;
/** Pins are deleted this long after they expire (the privacy policy says so). */
export const PIN_KEEP_DAYS = 30;
/** How often the map refreshes busker pins. */
export const BUSKER_POLL_MS = 45_000;

export const BUSKER_GENRES = REQUEST_GENRES;

/** Where tip links may point: known tip and link-in-bio sites, so pins can't carry any link. */
export const TIP_SITES: readonly { name: string; hosts: readonly string[] }[] = [
  { name: "PayPal.me", hosts: ["paypal.me", "paypal.com"] },
  { name: "Ko-fi", hosts: ["ko-fi.com"] },
  { name: "Buy Me a Coffee", hosts: ["buymeacoffee.com"] },
  { name: "Venmo", hosts: ["venmo.com", "account.venmo.com"] },
  { name: "Cash App", hosts: ["cash.app"] },
  { name: "Linktree", hosts: ["linktr.ee"] },
  { name: "Instagram", hosts: ["instagram.com"] },
];

const TIP_SITES_TEXT = "PayPal.me, Ko-fi, Buy Me a Coffee, Venmo, Cash App, Linktree or Instagram";

/**
 * A tip link as typed ("ko-fi.com/maria" or a full URL) made into an https URL, or null when it
 * isn't on one of the tip sites (PayPal links must be paypal.me or paypal.com/paypalme).
 */
export function tipUrl(typed: string): string | null {
  const text = typed.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const site = TIP_SITES.find((s) => s.hosts.includes(host));
  if (!site) return null;
  if (host === "paypal.com" && !url.pathname.toLowerCase().startsWith("/paypalme/")) return null;
  // A link to the site's home page tips nobody.
  if (url.pathname.replace(/\/+$/, "") === "") return null;
  url.protocol = "https:";
  url.hostname = host;
  return url.toString();
}

/** The tip site a link is on, for the pin's button ("Tip on Ko-fi"). */
export function tipSiteName(link: string): string | null {
  try {
    const host = new URL(link).hostname.toLowerCase().replace(/^www\./, "");
    return TIP_SITES.find((s) => s.hosts.includes(host))?.name ?? null;
  } catch {
    return null;
  }
}

const locationFields = {
  latitude: z
    .number()
    .finite()
    .min(TORONTO_BOUNDS.south, "BardFinder only covers Toronto for now")
    .max(TORONTO_BOUNDS.north, "BardFinder only covers Toronto for now"),
  longitude: z
    .number()
    .finite()
    .min(TORONTO_BOUNDS.west, "BardFinder only covers Toronto for now")
    .max(TORONTO_BOUNDS.east, "BardFinder only covers Toronto for now"),
  accuracy: z
    .number()
    .nonnegative()
    .finite()
    .max(
      GPS_MAX_ACCURACY_M,
      "Your location isn't accurate enough yet. Wait a moment and try again.",
    ),
};

const genre = z.enum(BUSKER_GENRES, "Pick a genre from the list");
const description = z
  .string()
  .trim()
  .max(80, "Keep the description to 80 characters")
  .nullish()
  .transform((value) => value || null);

/** "I'm Performing": the busker's own pin. */
export const performingSchema = z.object({
  ...locationFields,
  name: z
    .string()
    .trim()
    .min(1, "Enter your name or stage name")
    .max(40, "Keep the name to 40 characters"),
  genre,
  description,
  tipLink: z
    .string()
    .nullish()
    .transform((value, ctx) => {
      if (!value?.trim()) return null;
      const url = tipUrl(value);
      if (!url) {
        ctx.addIssue({ code: "custom", message: `Use a ${TIP_SITES_TEXT} link for tips` });
        return z.NEVER;
      }
      return url;
    }),
  hours: z
    .number()
    .int()
    .refine((h) => (PERFORMING_HOURS as readonly number[]).includes(h), "Pick 1 to 4 hours"),
});

/** "I Spotted a Busker". */
export const spottedSchema = z.object({ ...locationFields, genre, description });

export type PerformingInput = z.input<typeof performingSchema>;
export type SpottedInput = z.input<typeof spottedSchema>;

/** "45 min left", "2 h left", "1 h 20 min left". */
export function timeLeft(expiresAt: Date | string, now = new Date()): string {
  const minutes = Math.max(1, Math.round((new Date(expiresAt).getTime() - now.getTime()) / 60000));
  if (minutes < 60) return `${minutes} min left`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min left` : `${h} h left`;
}
