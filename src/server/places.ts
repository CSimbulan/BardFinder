// Place search for the Add Venue form, through Photon (photon.komoot.io), OpenStreetMap's free
// place search. The server asks it, not the phone, so a person's address typing goes from our
// server with no details of theirs, and the provider can be swapped (or self-hosted) in one file.
// Photon's public server is for fair use; a busy launch should move to a paid or self-hosted one.

import { type Place, type PlaceParts, placeLabel, TORONTO_BOX } from "../lib/places";

const PHOTON = "https://photon.komoot.io";
const TIMEOUT_MS = 5_000;
const [WEST, SOUTH, EAST, NORTH] = TORONTO_BOX;

type Feature = { properties: PlaceParts; geometry: { coordinates: [number, number] } };

/** PLACES_SEARCH=off (the e2e tests) answers "nothing found" without going out. */
const off = () => process.env.PLACES_SEARCH === "off";

async function photon(path: string, params: Record<string, string>): Promise<Feature[]> {
  if (off()) return [];
  const url = `${PHOTON}${path}?${new URLSearchParams({ lang: "en", ...params })}`;
  const response = await fetch(url, {
    headers: { "User-Agent": "BardFinder (venue address search)" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Place search answered ${response.status}`);
  const body = (await response.json()) as { features?: Feature[] };
  return body.features ?? [];
}

const inToronto = ([lng, lat]: [number, number]) =>
  lat >= SOUTH && lat <= NORTH && lng >= WEST && lng <= EAST;

const toPlace = (f: Feature, general: boolean): Place => ({
  label: placeLabel(f.properties, general),
  latitude: f.geometry.coordinates[1],
  longitude: f.geometry.coordinates[0],
});

/** Up to 5 places in Toronto matching `text`, nearest the centre first when they tie. */
export async function searchPlaces(text: string, general: boolean): Promise<Place[]> {
  const features = await photon("/api/", {
    q: text,
    limit: "8",
    lat: "43.6532",
    lon: "-79.3832",
    bbox: TORONTO_BOX.join(","),
  });
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const f of features) {
    if (!inToronto(f.geometry.coordinates)) continue;
    const place = toPlace(f, general);
    if (seen.has(place.label)) continue;
    seen.add(place.label);
    places.push(place);
    if (places.length === 5) break;
  }
  return places;
}

/** The words for the spot at a pin, or null when the search has nothing there. */
export async function placeAt(
  latitude: number,
  longitude: number,
  general: boolean,
): Promise<Place | null> {
  const [f] = await photon("/reverse", {
    lat: String(latitude),
    lon: String(longitude),
    limit: "1",
  });
  if (!f) return null;
  // Keep the pin where it was put: only the words come from the search.
  return { label: placeLabel(f.properties, general), latitude, longitude };
}
