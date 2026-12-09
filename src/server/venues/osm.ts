// Turns OpenStreetMap (Overpass API) results into BardFinder venues, and decides what a sync
// should write. Everything here is pure (no network, no database) so it can be unit-tested;
// sync.ts does the writing and scripts/sync-venues.mts the fetching.
// Ported from the old app's scripts/lib/osmVenues.mjs, with the same rules.
import { distanceMeters } from "../../lib/venues";

/** City of Toronto in OpenStreetMap / Wikidata. */
export const TORONTO_WIKIDATA = "Q172";

export const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

/** Places we treat as likely to have live music. */
export function buildOverpassQuery(wikidata = TORONTO_WIKIDATA) {
  return `[out:json][timeout:180];
area["wikidata"="${wikidata}"]->.city;
(
  nwr["amenity"~"^(bar|pub|nightclub|music_venue|biergarten|concert_hall)$"](area.city);
  nwr["amenity"="theatre"]["theatre:genre"!~"comedy"](area.city);
  nwr["live_music"="yes"](area.city);
);
out center tags;`;
}

export type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** The venue fields a sync owns, as OpenStreetMap has them. */
export type OsmVenue = {
  /** The id a new venue gets: "osm-node-123". */
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string | null;
  venueType: string;
  osmAmenity: string | null;
  liveMusic: boolean | null;
  openingHours: string | null;
  phone: string | null;
  website: string | null;
  instagram: string | null;
  osmType: string;
  osmId: number;
};

// Never shown, even if tagged live_music=yes.
const EXCLUDED_AMENITIES = new Set(["stripclub", "brothel", "karaoke_box", "swingerclub"]);
// Theatres that are really comedy clubs, cinemas or dinner shows.
const EXCLUDED_NAMES = /\b(comedy|cinema|lightbox|second city|yuk yuk'?s|medieval times)\b/i;

const AMENITY_TYPES: Record<string, string> = {
  bar: "bar",
  biergarten: "bar",
  pub: "pub",
  nightclub: "club",
  music_venue: "music_venue",
  concert_hall: "concert_hall",
  theatre: "theater",
  restaurant: "restaurant",
  fast_food: "restaurant",
  food_court: "restaurant",
  cafe: "cafe",
  ice_cream: "cafe",
};

export function venueTypeFor(tags: Record<string, string> = {}): string {
  // Most Toronto concert halls (Massey Hall, Danforth Music Hall…) are tagged amenity=theatre.
  if (tags.amenity === "theatre") {
    if (
      tags["theatre:type"] === "concert_hall" ||
      /philharmonic|concert|chamber_music|opera/.test(tags["theatre:genre"] ?? "")
    ) {
      return "concert_hall";
    }
    if (tags["theatre:type"] === "amphi") return "outdoor_space";
    return "theater";
  }
  if (tags.amenity && AMENITY_TYPES[tags.amenity]) return AMENITY_TYPES[tags.amenity]!;
  if (
    ["park", "garden", "bandstand", "outdoor_seating"].includes(tags.leisure ?? "") ||
    tags.amenity === "bandstand"
  ) {
    return "outdoor_space";
  }
  return "other";
}

/** A tag's trimmed text, or null when it's missing or blank. */
function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim() || null;
}

export function buildAddress(tags: Record<string, string> = {}): string | null {
  const street = [clean(tags["addr:housenumber"]), clean(tags["addr:street"])]
    .filter(Boolean)
    .join(" ");
  const unit = clean(tags["addr:unit"]);
  const withUnit = street && unit ? `${street}, Unit ${unit}` : street;
  return withUnit || clean(tags["addr:full"]);
}

export function normalizeWebsite(value: unknown): string | null {
  const url = clean(value);
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/** "https://www.instagram.com/horseshoetavern/" or "horseshoetavern" -> "@horseshoetavern" */
export function normalizeInstagram(value: unknown): string | null {
  const raw = clean(value);
  if (!raw) return null;
  const fromUrl = raw.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  const handle = (fromUrl ? fromUrl[1]! : raw).replace(/^@/, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9._]+$/.test(handle) ? `@${handle}` : null;
}

function liveMusicFlag(value: string | undefined): boolean | null {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** One Overpass element -> the venue fields a sync owns, or null for places we skip. */
export function normalizeElement(el: OsmElement): OsmVenue | null {
  const tags = el.tags ?? {};
  const name = clean(tags.name);
  if (!name) return null;
  if (EXCLUDED_AMENITIES.has(tags.amenity ?? "")) return null;
  if (tags.amenity === "theatre" && EXCLUDED_NAMES.test(name)) return null;

  const latitude = el.lat ?? el.center?.lat;
  const longitude = el.lon ?? el.center?.lon;
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;

  return {
    id: `osm-${el.type}-${el.id}`,
    name,
    latitude: round6(latitude),
    longitude: round6(longitude),
    address: buildAddress(tags),
    venueType: venueTypeFor(tags),
    osmAmenity: tags.amenity ?? tags.leisure ?? null,
    liveMusic: liveMusicFlag(tags.live_music),
    openingHours: clean(tags.opening_hours),
    phone: clean(tags.phone) ?? clean(tags["contact:phone"]),
    website: normalizeWebsite(tags.website ?? tags["contact:website"] ?? tags.url),
    instagram: normalizeInstagram(tags["contact:instagram"] ?? tags.instagram),
    osmType: el.type,
    osmId: el.id,
  };
}

/** "The Horseshoe Tavern" -> "horseshoe tavern", "Lee's Palace" -> "lees palace" */
export function normalizeName(name: string): string {
  return (clean(name) ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^the\s+/, "")
    .trim();
}

export function namesMatch(a: string, b: string): boolean {
  const x = normalizeName(a);
  const y = normalizeName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [shorter, longer] = x.length <= y.length ? [x, y] : [y, x];
  return shorter.length >= 4 && ` ${longer} `.includes(` ${shorter} `);
}

const FILLER_WORDS = new Set([
  "and",
  "bar",
  "the",
  "of",
  "cafe",
  "pub",
  "tavern",
  "hall",
  "club",
  "lounge",
  "restaurant",
]);

/**
 * Share of distinctive words two names have in common, e.g. "Rex Hotel Jazz Bar" vs
 * "Rex Jazz & Blues Bar" -> {rex, jazz} of {rex, hotel, jazz, blues} = 0.5
 */
export function nameSimilarity(a: string, b: string): number {
  const words = (s: string) =>
    new Set(
      normalizeName(s)
        .split(" ")
        .filter((w) => w && !FILLER_WORDS.has(w)),
    );
  const x = words(a);
  const y = words(b);
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / new Set([...x, ...y]).size;
}

export const CURATED_MATCH_METERS = 150;
/** Looser name matches only count when the two points are this close. */
export const CURATED_FUZZY_METERS = 75;

type Located = { name: string; latitude: number; longitude: number };

/** The hand-picked venue (v1…v33) an OSM venue is, if any: the same name, close by. */
export function matchCurated<T extends Located>(
  venue: Located,
  curated: T[],
  maxMeters = CURATED_MATCH_METERS,
): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const candidate of curated) {
    const d = distanceMeters(venue, candidate);
    const ok =
      (namesMatch(venue.name, candidate.name) && d <= maxMeters) ||
      (nameSimilarity(venue.name, candidate.name) >= 0.5 && d <= CURATED_FUZZY_METERS);
    if (ok && d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}

/** OSM sometimes has the same bar twice (a node and the building outline). Keep the richer one. */
export function dedupeVenues(venues: OsmVenue[], maxMeters = 60): OsmVenue[] {
  const richness = (v: OsmVenue) =>
    [v.address, v.openingHours, v.phone, v.website, v.instagram].filter(Boolean).length +
    (v.osmType === "node" ? 0.5 : 0);
  const kept: OsmVenue[] = [];
  const sorted = [...venues].sort((a, b) => richness(b) - richness(a) || a.id.localeCompare(b.id));
  for (const venue of sorted) {
    // Same spot and the same or a contained name ("Rock N' Horse" / "Rock 'N' Horse Saloon").
    const duplicate = kept.some(
      (k) => namesMatch(k.name, venue.name) && distanceMeters(k, venue) <= maxMeters,
    );
    if (!duplicate) kept.push(venue);
  }
  return kept.sort((a, b) => a.id.localeCompare(b.id));
}

export function normalizeOverpass(json: { elements?: OsmElement[] }): OsmVenue[] {
  const venues = (json.elements ?? []).map(normalizeElement).filter((v) => v !== null);
  return dedupeVenues(venues);
}

/** The synced fields of a venue already in the database, plus what planning needs. */
export type ExistingVenue = Omit<OsmVenue, "id" | "osmType" | "osmId"> & {
  id: string;
  source: string;
  active: boolean;
  missingSince: Date | null;
  osmType: string | null;
  osmId: number | null;
};

/** The synced fields a sync writes (never the app's own: points, hidden, owner, offers…). */
export type SyncedFields = Omit<OsmVenue, "id">;

const SYNCED_KEYS = [
  "name",
  "latitude",
  "longitude",
  "address",
  "venueType",
  "osmAmenity",
  "liveMusic",
  "openingHours",
  "phone",
  "website",
  "instagram",
  "osmType",
  "osmId",
] as const satisfies (keyof SyncedFields)[];

export type SyncPlan = {
  /** New venues, with the id they get. */
  creates: OsmVenue[];
  /** Existing venues whose synced fields changed (only the changed fields), or that came back. */
  updates: { id: string; data: Partial<SyncedFields> & { active?: true; missingSince?: null } }[];
  /** Venues that left OpenStreetMap: hidden from the map, kept for their check-ins and events. */
  deactivate: string[];
  /** Ids of every existing venue this sync saw, unchanged or not. */
  seen: string[];
  matchedCurated: { id: string; name: string; osmName: string }[];
  unmatchedCurated: { id: string; name: string }[];
};

/**
 * Decides what to write. `existing` is every venue in the database. Hand-picked (SEED) venues
 * are merged with the OSM venue they match, keep their own name, and keep details OSM lacks.
 * Venues people added themselves (USER) and Ticketmaster's are never touched.
 */
export function planSync(osmVenues: OsmVenue[], existing: ExistingVenue[]): SyncPlan {
  const byOsmKey = new Map<string, ExistingVenue>();
  const curatedPool: ExistingVenue[] = [];
  for (const venue of existing) {
    if (venue.osmType && venue.osmId !== null)
      byOsmKey.set(`${venue.osmType}/${venue.osmId}`, venue);
    else if (venue.source === "SEED") curatedPool.push(venue);
  }

  const used = new Set<string>();
  const plan: SyncPlan = {
    creates: [],
    updates: [],
    deactivate: [],
    seen: [],
    matchedCurated: [],
    unmatchedCurated: [],
  };

  for (const venue of osmVenues) {
    let target = byOsmKey.get(`${venue.osmType}/${venue.osmId}`);
    if (!target) {
      target =
        matchCurated(
          venue,
          curatedPool.filter((c) => !used.has(c.id)),
        ) ?? undefined;
      if (target) {
        used.add(target.id);
        plan.matchedCurated.push({ id: target.id, name: target.name, osmName: venue.name });
      }
    }
    if (!target) {
      plan.creates.push(venue);
      continue;
    }

    plan.seen.push(target.id);
    const curated = target.source === "SEED";
    const data: SyncPlan["updates"][number]["data"] = {};
    for (const key of SYNCED_KEYS) {
      const value = venue[key];
      // Hand-picked venues keep their own name, and their phone/website/etc. where OSM has none.
      if (curated && (key === "name" || value === null)) continue;
      if (target[key] !== value) (data as Record<string, unknown>)[key] = value;
    }
    if (!target.active) data.active = true;
    if (target.missingSince) data.missingSince = null;
    if (Object.keys(data).length > 0) plan.updates.push({ id: target.id, data });
  }

  // Hand-picked venues stay even if OSM loses them: they have QR codes, deals and events.
  const seenKeys = new Set(osmVenues.map((v) => `${v.osmType}/${v.osmId}`));
  plan.deactivate = existing
    .filter(
      (v) =>
        v.osmType && v.active && v.source !== "SEED" && !seenKeys.has(`${v.osmType}/${v.osmId}`),
    )
    .map((v) => v.id);
  plan.unmatchedCurated = curatedPool
    .filter((c) => !used.has(c.id))
    .map((c) => ({ id: c.id, name: c.name }));
  return plan;
}

export function summarize(osmVenues: Pick<OsmVenue, "venueType" | "openingHours">[]) {
  const byType: Record<string, number> = {};
  let withHours = 0;
  for (const v of osmVenues) {
    byType[v.venueType] = (byType[v.venueType] ?? 0) + 1;
    if (v.openingHours) withHours++;
  }
  return { total: osmVenues.length, withHours, byType };
}
