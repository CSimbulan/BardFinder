// Turning a spot on the map into words, and back: the Add Venue form's address box suggests places
// as you type, and moving the pin fills the address in. The server asks Photon (OpenStreetMap's
// place search, photon.komoot.io); these are the rules for how a place reads, shared and tested.

/** A place the address box can offer: what to show and where it is. */
export type Place = { label: string; latitude: number; longitude: number };

/** The parts of a Photon result that the label is made from. */
export type PlaceParts = {
  name?: string | null;
  housenumber?: string | null;
  street?: string | null;
  district?: string | null;
  locality?: string | null;
  city?: string | null;
  osm_key?: string | null;
  osm_value?: string | null;
};

/** How far a typed address may be from the pin before the form asks to fix one of them. */
export const PIN_MATCH_METRES = 300;

/** Searches shorter than this aren't sent. */
export const PLACE_SEARCH_MIN = 3;
/** Searches are cut to this length. */
export const PLACE_SEARCH_MAX = 120;

/** Toronto, for biasing and limiting the search: [west, south, east, north]. */
export const TORONTO_BOX = [-79.64, 43.58, -79.11, 43.86] as const;

const clean = (s?: string | null) => s?.trim() || null;

/**
 * The words for a place. A street address reads "22 Dundas St W"; a named place (a park, a
 * parking lot, a bar) reads by its name, with its street after it; anything else reads "Near"
 * its street. `general` leaves out the house number, for house shows, whose exact address isn't
 * shown publicly.
 */
export function placeLabel(p: PlaceParts, general = false): string {
  const street = clean(p.street);
  // Photon's "locality" is the neighbourhood (Kensington Market); its "district" is often an
  // electoral riding (Spadina—Fort York), so it only stands in when there's no neighbourhood.
  const area = clean(p.locality) ?? clean(p.district) ?? clean(p.city);
  const number = clean(p.housenumber);
  const name = clean(p.name);
  const withArea = (text: string) => (area && !text.includes(area) ? `${text}, ${area}` : text);

  if (general) {
    if (street) return withArea(street);
    return area ?? name ?? "Toronto";
  }
  // A named place (a park, a bar) that isn't just the street itself. Parks get a house number
  // too, so the name comes first.
  if (name && name !== street) {
    const where = street ? (number ? `${number} ${street}` : street) : null;
    return where ? `${name} · ${where}` : withArea(name);
  }
  if (number && street) return `${number} ${street}`;
  if (p.osm_value === "parking") return street ? `Parking lot on ${street}` : "Parking lot";
  if (street) return withArea(`Near ${street}`);
  return area ?? "Toronto";
}

/** The distance in metres between two points (haversine). */
export function metresBetween(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** "2.1 km" or "450 m", for telling someone how far apart the pin and the address are. */
export function distanceText(metres: number): string {
  return metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 10) * 10} m`;
}
