// A player's character and public profile: the choices the character screens offer, and the rules
// the server checks them against (the same zod schemas validate in the browser and on the server).
import { z } from "zod";
import { GENRE_IDS } from "./genres";

export const SKIN_TONES = [
  "#FFDBB4",
  "#EDB98A",
  "#D08B5B",
  "#AE5D29",
  "#694D3D",
  "#F8D5C2",
] as const;

// prettier-ignore
export const HAIR_COLORS = ["#1a1a1a", "#4a3728", "#8B5E3C", "#C4A44A", "#E8C766", "#D4607A", "#7B4EA0", "#22d3ee", "#ec4899", "#ffffff"] as const;

export const HAIR_STYLES = [
  { id: "short", label: "Short", emoji: "💇" },
  { id: "long", label: "Long", emoji: "👩" },
  { id: "curly", label: "Curly", emoji: "🌀" },
  { id: "mohawk", label: "Mohawk", emoji: "🤘" },
  { id: "bun", label: "Bun", emoji: "🎀" },
  { id: "bald", label: "Bald", emoji: "🧑‍🦲" },
] as const;

/**
 * The base outfit every bard starts in: "skin" (bare, the default: the bard's own skin tone, as
 * plain as it gets) or a colour. Clothes from the store cover it, in their own colours.
 */
export const BARE_OUTFIT = "skin";
// prettier-ignore
export const OUTFIT_COLORS = [BARE_OUTFIT, "#1a1a2e", "#16213e", "#0f3460", "#533483", "#e94560", "#f5a623", "#22d3ee", "#2ecc71", "#e74c3c", "#ffffff"] as const;

/**
 * Genres a player can pick as favourites (when making their character and on their profile).
 * Discover filters shows by them, so they're the shared list in ./genres.
 */
export const FAVORITE_GENRES = GENRE_IDS;

export const PLAYER_NAME_MAX = 24;
export const DEFAULT_PLAYER_NAME = "Music Explorer";

/** No control characters (new lines, tabs, invisible formatting). */
const PRINTABLE = /^[^\p{Cc}\p{Cf}]*$/u;

/** The name other players see. */
export const playerNameSchema = z
  .string()
  .trim()
  .min(1, "Choose a name")
  .max(PLAYER_NAME_MAX, `Names are at most ${PLAYER_NAME_MAX} characters`)
  .regex(PRINTABLE, "Names can't contain special characters");

export const characterSchema = z.object({
  skin: z.enum(SKIN_TONES, "Pick a skin tone from the list"),
  hair: z.enum(
    HAIR_STYLES.map((h) => h.id),
    "Pick a hair style from the list",
  ),
  hairColor: z.enum(HAIR_COLORS, "Pick a hair colour from the list"),
  outfit: z.enum(OUTFIT_COLORS, "Pick an outfit colour from the list"),
});

export type Character = z.output<typeof characterSchema>;

export const DEFAULT_CHARACTER: Character = {
  skin: SKIN_TONES[0],
  hair: "short",
  hairColor: HAIR_COLORS[0],
  outfit: BARE_OUTFIT,
};

/**
 * The colour the base body is drawn in: always the skin tone. Bards are bare under their clothes;
 * all colour comes from clothes. (The saved outfit colour is no longer used.)
 */
export const outfitColor = (look: { skin?: string; outfit?: string } | null | undefined) =>
  look?.skin ?? SKIN_TONES[0];

/** A stored character, or null if there isn't a valid one. */
export function parseCharacter(value: unknown): Character | null {
  const result = characterSchema.safeParse(value);
  return result.success ? result.data : null;
}

export const favoriteGenresSchema = z
  .array(z.enum(FAVORITE_GENRES, "Pick genres from the list"))
  .max(FAVORITE_GENRES.length)
  .transform((genres) => [...new Set(genres)]);

/** A new player's genres: at least one, so Discover has something to go on. */
export const newPlayerGenresSchema = favoriteGenresSchema.refine(
  (genres) => genres.length > 0,
  "Pick at least one genre",
);
