// The H line icons for venue types: 24×24, drawn with a round ink stroke (as the nav icons are).
// Plain path data, so the map's Leaflet pins (HTML strings) and React screens draw the same thing.

const NOTE = "M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0z";

export const VENUE_GLYPHS: Record<string, string> = {
  // A beer mug.
  bar: "M6 8h9v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M6 8a3 3 0 0 1 3-4h3a3 3 0 0 1 3 4",
  pub: "M6 8h9v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M6 8a3 3 0 0 1 3-4h3a3 3 0 0 1 3 4",
  // A record.
  club: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 14a2 2 0 1 0 0-4a2 2 0 0 0 0 4zM12 6.5a5.5 5.5 0 0 0-5.5 5.5",
  // A guitar.
  music_venue:
    "M19 3l2 2l-2 1l-6 6M13 12a4 4 0 0 0-5.5-.5L5 14a3.5 3.5 0 0 0 5 5l2.5-2.5A4 4 0 0 0 13 12zM8 15l1 1",
  // Columns under a roof.
  concert_hall: "M3 9l9-5l9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 21h18",
  // Fork and knife.
  restaurant: "M7 3v7a2 2 0 0 0 2 2v9M11 3v7M7 3v4M17 21V3c-2 1-3 4-3 7h3",
  // A tree.
  outdoor_space: "M12 21v-6M12 15a6 6 0 0 0 6-6a6 6 0 0 0-12 0a6 6 0 0 0 6 6z",
  // A cup.
  cafe: "M5 9h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5zM16 11h1a3 3 0 0 1 0 6h-1M9 3v3M12 3v3",
  // A ticket.
  theater: "M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2zM13 6v12",
  other: NOTE,
};

export const venueGlyph = (type: string | null | undefined) => VENUE_GLYPHS[type ?? ""] ?? NOTE;

/** The glyph as an SVG string, for HTML built outside React (the map pins). */
export function venueGlyphSvg(type: string | null | undefined, size = 18) {
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#241c2b" ` +
    `stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${venueGlyph(type)}"/></svg>`
  );
}
