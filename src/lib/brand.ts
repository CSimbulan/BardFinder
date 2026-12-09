// BardFinder's colours, as the app uses them (dark navy with cyan, blue, purple and pink).
// Colours that carry white text keep at least 4.5:1 contrast with white.

export const BRAND = {
  navy: "#0a0a1e",
  cyan: "#22d3ee",
  blue: "#3b82f6",
  purple: "#8b5cf6",
  pink: "#ec4899",
  /** Cyan dark enough for white text and for text on white (5.4:1). */
  cyanDark: "#0e7490",
} as const;

/** The strip along the top of cards: cyan → blue → purple → pink. */
export const BRAND_GRADIENT = `linear-gradient(90deg, ${BRAND.cyan}, ${BRAND.blue}, ${BRAND.purple}, ${BRAND.pink})`;
