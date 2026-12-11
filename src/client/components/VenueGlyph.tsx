import { venueGlyph } from "@/lib/venue-glyphs";

/** A venue type's H line icon (see venue-glyphs.ts). Decorative: the name says what it is. */
export function VenueGlyph({
  type,
  size = 22,
}: {
  type: string | null | undefined;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", flexShrink: 0 }}
    >
      <path d={venueGlyph(type)} />
    </svg>
  );
}
