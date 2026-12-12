// Sharing your location: off unless you turn it on (Settings → Share My Location), and always for
// a set time (15, 30 or 60 minutes), after which it switches itself off. Off, your position stays
// on your device: the map and check-ins use it there and nothing is saved. On, the open app sends
// it about once a minute, and only the friends you chose (or all your friends) see you on the map.
// Nobody else does, admins included.

/** A shared position older than this isn't shown: the app was closed or sharing stopped. */
export const LOCATION_FRESH_MS = 30 * 60 * 1000;

/** How often the open map sends your position while you share it. */
export const LOCATION_SEND_MS = 60 * 1000;

/** How long a player can share for, in minutes. Sharing always ends on its own. */
export const SHARE_MINUTES = [15, 30, 60] as const;
export type ShareMinutes = (typeof SHARE_MINUTES)[number];

/** Who sees a sharing player: all their friends, or only the friends they picked. */
export type LocationAudience = "ALL" | "CHOSEN";

/** The most friends a player can pick. */
export const MAX_CHOSEN_FRIENDS = 500;

/** The player's settings JSON (Profile.settings). Unknown or missing keys mean off. */
export type PlayerSettings = {
  shareLocation: boolean;
  /** When sharing switches itself off; sharing without one counts as off. */
  shareUntil: Date | null;
  audience: LocationAudience;
  /** The friends picked when audience is CHOSEN (user ids). */
  friendIds: string[];
};

export function parseSettings(value: unknown): PlayerSettings {
  const settings = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const until = typeof settings.shareUntil === "string" ? new Date(settings.shareUntil) : null;
  return {
    shareLocation: settings.shareLocation === true,
    shareUntil: until && !Number.isNaN(until.getTime()) ? until : null,
    audience: settings.shareAudience === "CHOSEN" ? "CHOSEN" : "ALL",
    friendIds: Array.isArray(settings.shareFriendIds)
      ? settings.shareFriendIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

/** Whether the player is sharing right now: turned on, and the timer hasn't run out. */
export const sharingNow = (settings: PlayerSettings, now = new Date()) =>
  settings.shareLocation && settings.shareUntil !== null && settings.shareUntil > now;

/** Whether a sharing player's friend `viewerId` may see them. */
export const canSee = (settings: PlayerSettings, viewerId: string, now = new Date()) =>
  sharingNow(settings, now) &&
  (settings.audience === "ALL" || settings.friendIds.includes(viewerId));

/** "9:42 PM": when sharing ends, in the player's own clock. */
export const endsAt = (until: string | Date) =>
  new Date(until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Whether a latitude and longitude are real coordinates. */
export const validCoordinates = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  Math.abs(latitude) <= 90 &&
  Math.abs(longitude) <= 180;
