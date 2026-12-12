import { isShowCode } from "./hosting";

// Short links on the app's own address: /therainbirds (a band), /horseshoe (a venue), /maya (a
// host). One list for all three, first come first served. Show codes (/k7q3) share the same
// space, so a name can never look like one, and the app's own pages can never be names.

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;

/**
 * Names the app keeps: its pages (today's and likely ones), and words people could mistake for
 * the app itself. A test checks every folder in src/app is in here.
 */
export const RESERVED_HANDLES = new Set([
  // Today's pages and files.
  "achievements",
  "add-venue",
  "admin",
  "api",
  "app-icon",
  "apple-icon",
  "artist",
  "artists",
  "bag", // The Bag's own page (its own PR).
  "calendar",
  "character",
  "create-event",
  "discover",
  "edit-character",
  "event",
  "following",
  "forgot-password",
  "friends",
  "guidelines",
  "help",
  "icon",
  "inbox",
  "manifest",
  "map",
  "my-events",
  "privacy",
  "profile",
  "reset-password",
  "search",
  "settings",
  "signin",
  "signup",
  "stats",
  "store",
  "terms",
  "venue",
  "verify-email",
  // Pages likely to come, and look-alikes.
  "about",
  "account",
  "app",
  "bard",
  "bardfinder",
  "blog",
  "contact",
  "door",
  "events",
  "faq",
  "home",
  "host",
  "hosts",
  "jobs",
  "login",
  "logout",
  "news",
  "official",
  "press",
  "shows",
  "signout",
  "staff",
  "status",
  "support",
  "team",
  "tickets",
  "toronto",
  "venues",
  "www",
]);

/** A name as stored: lower case, spaces and dots made into dashes, "@" dropped. */
export function cleanHandle(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[\s._]+/g, "-");
}

/** Why `name` (cleaned) can't be a link name, or null when it can. */
export function handleProblem(name: string): string | null {
  if (name.length < HANDLE_MIN) return `At least ${HANDLE_MIN} characters`;
  if (name.length > HANDLE_MAX) return `At most ${HANDLE_MAX} characters`;
  if (!/^[a-z0-9-]+$/.test(name)) return "Letters, numbers and dashes only";
  if (!/^[a-z]/.test(name)) return "Start with a letter";
  if (name.endsWith("-") || name.includes("--")) return "No dash at the end or two in a row";
  if (RESERVED_HANDLES.has(name)) return "That name is taken";
  // Show codes are 4–6 letters and digits with a digit; a name like that could clash with one.
  if (isShowCode(name)) return "That looks like a show code. Add a letter or two";
  return null;
}

/** "bard.website/maya", from the address the app is on. */
export const handleLink = (host: string, name: string) => `${host}/${name}`;
