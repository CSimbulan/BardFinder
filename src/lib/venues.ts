// Venue helpers shared by the client and the server: type icons, check-in points, distances and
// the compact venue list the map loads. Pure code, no dependencies.

/** The emoji each venue type shows on the map, the bottom sheet and the venue page. */
export const VENUE_ICONS: Record<string, string> = {
  bar: "🍺",
  pub: "🍻",
  club: "🌃",
  music_venue: "🎸",
  concert_hall: "🏛️",
  restaurant: "🍽️",
  outdoor_space: "🌳",
  cafe: "☕",
  theater: "🎭",
  other: "🎶",
};

export const venueIcon = (type: string | null | undefined) => VENUE_ICONS[type ?? ""] ?? "🎵";

/** Check-in points for a venue that has no points of its own, by type. */
export const DEFAULT_POINTS: Record<string, number> = {
  concert_hall: 50,
  club: 25,
  theater: 25,
  music_venue: 25,
  bar: 10,
  pub: 10,
  restaurant: 10,
  cafe: 10,
  outdoor_space: 10,
  other: 10,
};

/** What a check-in at this venue earns: its own points, else the default for its type. */
export function venuePoints(venue: { qrPoints?: number | null; venueType?: string | null }) {
  return venue.qrPoints ?? DEFAULT_POINTS[venue.venueType ?? ""] ?? 10;
}

/** "music_venue" -> "music venue", as the old app showed types. */
export const typeLabel = (type: string | null | undefined) => (type ?? "").replace("_", " ");

type Point = { latitude: number; longitude: number };

/** Distance in metres between two points (haversine). */
export function distanceMeters(a: Point, b: Point): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * One venue in the list the map loads (GET /api/venues). Keys are short because the list holds
 * every venue in the city: id, name, lat, lng, type, points, then address, website, hours and
 * supporter only when the venue has them.
 */
export type MapVenueEntry = {
  id: string;
  n: string;
  lat: number;
  lng: number;
  t: string;
  pts: number;
  a?: string;
  w?: string;
  oh?: string;
  sup?: true;
};

/** A map venue with readable field names. */
export type MapVenue = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  venueType: string;
  points: number;
  address: string | null;
  website: string | null;
  hours: string | null;
  isSupporter: boolean;
};

export function fromMapEntry(e: MapVenueEntry): MapVenue {
  return {
    id: e.id,
    name: e.n,
    latitude: e.lat,
    longitude: e.lng,
    venueType: e.t,
    points: e.pts,
    address: e.a ?? null,
    website: e.w ?? null,
    hours: e.oh ?? null,
    isSupporter: e.sup === true,
  };
}

/** Venue types whose building stands up on the map every day: places built for music. Others
 * (a cafe, a bar, a restaurant) stand up only on a day they have a show. */
const MUSIC_FIRST = new Set(["music_venue", "concert_hall", "club", "theater"]);

export const standsUp = (venueType: string | null | undefined, showToday: boolean) =>
  showToday || MUSIC_FIRST.has(venueType ?? "");
