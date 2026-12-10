// A player's character and public profile: the choices the character screens offer, and the rules
// the server checks them against (the same zod schemas validate in the browser and on the server).
import { z } from "zod";
import { containsBadWord } from "./name-filter";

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
 * Discover filters shows by them, so it's a fixed list: a genre that's missing gets added here.
 */
// prettier-ignore
export const GENRES = [
  { id: "rock", emoji: "🎸", color: "#ef4444" },
  { id: "pop", emoji: "✨", color: "#f472b6" },
  { id: "jazz", emoji: "🎷", color: "#f59e0b" },
  { id: "blues", emoji: "🎺", color: "#3b82f6" },
  { id: "country", emoji: "🤠", color: "#d97706" },
  { id: "electronic", emoji: "🎧", color: "#a855f7" },
  { id: "hip_hop", emoji: "🎤", color: "#f97316" },
  { id: "reggae", emoji: "🌿", color: "#22c55e" },
  { id: "folk", emoji: "🪕", color: "#84cc16" },
  { id: "classical", emoji: "🎼", color: "#e879f9" },
  { id: "indie", emoji: "🎻", color: "#22d3ee" },
  { id: "punk", emoji: "🤘", color: "#ec4899" },
  { id: "metal", emoji: "🔥", color: "#6b7280" },
  { id: "r&b", emoji: "💜", color: "#8b5cf6" },
  { id: "alternative", emoji: "🌀", color: "#14b8a6" },
  { id: "indie_rock", emoji: "📻", color: "#06b6d4" },
  { id: "dream_pop", emoji: "☁️", color: "#c084fc" },
  { id: "shoegaze", emoji: "👟", color: "#6366f1" },
  { id: "ambient", emoji: "🌙", color: "#64748b" },
  { id: "house", emoji: "🏠", color: "#eab308" },
  { id: "techno", emoji: "🤖", color: "#0ea5e9" },
  { id: "lo_fi", emoji: "📼", color: "#a78bfa" },
  { id: "afrobeats", emoji: "🥁", color: "#f59e0b" },
  { id: "soul", emoji: "💫", color: "#fb923c" },
  { id: "funk", emoji: "🕺", color: "#d946ef" },
  { id: "trap", emoji: "🔊", color: "#ef4444" },
  { id: "math_rock", emoji: "🧮", color: "#0ea5e9" },
  { id: "prog_metal", emoji: "⚡", color: "#475569" },
] as const;

export type GenreId = (typeof GENRES)[number]["id"];

/** The genre ids, for validation. */
export const FAVORITE_GENRES = GENRES.map((g) => g.id) as [GenreId, ...GenreId[]];

/** A genre's emoji and colour, or undefined for an id that isn't in the list. */
export const genreInfo = (id: string) => GENRES.find((g) => g.id === id);

/** "hip_hop" → "hip hop" (shown capitalised by CSS). */
export const genreLabel = (id: string) => id.replace(/_/g, " ");

export const PLAYER_NAME_MAX = 24;
export const DEFAULT_PLAYER_NAME = "Music Explorer";

export const NAME_NOT_ALLOWED = "Please choose an appropriate name!";

/** No control characters (new lines, tabs, invisible formatting). */
const PRINTABLE = /^[^\p{Cc}\p{Cf}]*$/u;

/** The name other players see. */
export const playerNameSchema = z
  .string()
  .trim()
  .min(1, "Choose a name")
  .max(PLAYER_NAME_MAX, `Names are at most ${PLAYER_NAME_MAX} characters`)
  .regex(PRINTABLE, "Names can't contain special characters")
  .refine((name) => !containsBadWord(name), NAME_NOT_ALLOWED);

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

/** The colour the base outfit is drawn in: the skin tone when it's bare. */
export const outfitColor = (look: { skin?: string; outfit?: string } | null | undefined) =>
  !look?.outfit || look.outfit === BARE_OUTFIT ? (look?.skin ?? SKIN_TONES[0]) : look.outfit;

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
