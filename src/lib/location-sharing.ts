// Sharing your location: off unless you turn it on (Settings → Share My Location). Off, your
// position stays on your device: the map uses it and nothing is sent. On, the app sends it about
// once a minute while it's open, and your friends (and admins) see you on the map.

/** A shared position older than this isn't shown: the app was closed or sharing stopped. */
export const LOCATION_FRESH_MS = 30 * 60 * 1000;

/** How often the open map sends your position while you share it. */
export const LOCATION_SEND_MS = 60 * 1000;

/** The player's settings JSON (Profile.settings). Unknown or missing keys mean off. */
export type PlayerSettings = { shareLocation: boolean };

export function parseSettings(value: unknown): PlayerSettings {
  const settings = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { shareLocation: settings.shareLocation === true };
}

/** Whether a latitude and longitude are real coordinates. */
export const validCoordinates = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  Math.abs(latitude) <= 90 &&
  Math.abs(longitude) <= 180;
