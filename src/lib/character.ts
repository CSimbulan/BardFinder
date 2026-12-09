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

// prettier-ignore
export const OUTFIT_COLORS = ["#1a1a2e", "#16213e", "#0f3460", "#533483", "#e94560", "#f5a623", "#22d3ee", "#2ecc71", "#e74c3c", "#ffffff"] as const;

/** Music vibes to pick from. "other" isn't a vibe: it opens a box to type your own. */
// prettier-ignore
export const VIBES = [
  { id: "rock", label: "Rock", emoji: "🎸", color: "#ef4444" },
  { id: "jazz", label: "Jazz", emoji: "🎷", color: "#f59e0b" },
  { id: "electronic", label: "Electronic", emoji: "🎧", color: "#a855f7" },
  { id: "indie", label: "Indie", emoji: "🎻", color: "#22d3ee" },
  { id: "punk", label: "Punk", emoji: "🤘", color: "#ec4899" },
  { id: "folk", label: "Folk", emoji: "🪕", color: "#84cc16" },
  { id: "hip_hop", label: "Hip Hop", emoji: "🎤", color: "#f97316" },
  { id: "blues", label: "Blues", emoji: "🎺", color: "#3b82f6" },
  { id: "reggae", label: "Reggae", emoji: "🌿", color: "#22c55e" },
  { id: "metal", label: "Metal", emoji: "🔥", color: "#6b7280" },
  { id: "classical", label: "Classical", emoji: "🎼", color: "#e879f9" },
  { id: "country", label: "Country", emoji: "🤠", color: "#d97706" },
  { id: "dream_pop", label: "Dream Pop", emoji: "☁️", color: "#c084fc" },
  { id: "prog_metal", label: "Prog Metal", emoji: "⚡", color: "#475569" },
  { id: "math_rock", label: "Math Rock", emoji: "🧮", color: "#0ea5e9" },
  { id: "shoegaze", label: "Shoegaze", emoji: "👟", color: "#6366f1" },
  { id: "other", label: "Other...", emoji: "✏️", color: "#64748b" },
] as const;

/** Genres a player can list as favourites on their profile. */
// prettier-ignore
export const FAVORITE_GENRES = [
  "rock", "pop", "jazz", "blues", "country", "electronic", "hip_hop", "reggae", "folk", "classical",
  "indie", "punk", "metal", "r&b", "alternative", "indie_rock", "dream_pop", "shoegaze", "ambient",
  "house", "techno", "lo_fi", "afrobeats", "soul", "funk", "trap",
] as const;

/** "hip_hop" → "hip hop" (shown capitalised by CSS). */
export const genreLabel = (id: string) => id.replace(/_/g, " ");

export const PLAYER_NAME_MAX = 24;
export const CUSTOM_VIBE_MAX = 30;
export const DEFAULT_PLAYER_NAME = "Music Explorer";

export const NAME_NOT_ALLOWED = "Please choose an appropriate name!";
export const GENRE_NOT_ALLOWED = "That genre name isn't allowed!";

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

/** A genre typed into "Other...", stored lower-cased like the old app did. */
export const customVibeSchema = z
  .string()
  .trim()
  .min(1, "Type your genre")
  .max(CUSTOM_VIBE_MAX, `Genres are at most ${CUSTOM_VIBE_MAX} characters`)
  .regex(PRINTABLE, "Genres can't contain special characters")
  .refine((genre) => !containsBadWord(genre), GENRE_NOT_ALLOWED)
  .transform((genre) => genre.toLowerCase());

const PICKED_VIBES = VIBES.map((v) => v.id).filter((id) => id !== "other");

/** A vibe from the list, or the player's own genre (with the typed-genre rules' messages). */
const vibeSchema = z.string().transform((vibe, ctx) => {
  if ((PICKED_VIBES as string[]).includes(vibe)) return vibe;
  // "other" is the button that opens the box, not a genre.
  const custom = vibe.trim().toLowerCase() === "other" ? null : customVibeSchema.safeParse(vibe);
  if (custom?.success) return custom.data;
  ctx.addIssue({ code: "custom", message: custom?.error.issues[0]?.message ?? "Pick a vibe" });
  return z.NEVER;
});

export const characterSchema = z.object({
  skin: z.enum(SKIN_TONES, "Pick a skin tone from the list"),
  hair: z.enum(
    HAIR_STYLES.map((h) => h.id),
    "Pick a hair style from the list",
  ),
  hairColor: z.enum(HAIR_COLORS, "Pick a hair colour from the list"),
  outfit: z.enum(OUTFIT_COLORS, "Pick an outfit colour from the list"),
  vibe: vibeSchema,
});

export type Character = z.output<typeof characterSchema>;

export const DEFAULT_CHARACTER: Character = {
  skin: SKIN_TONES[0],
  hair: "short",
  hairColor: HAIR_COLORS[0],
  outfit: OUTFIT_COLORS[0],
  vibe: "rock",
};

/** A stored character, or null if there isn't a valid one. */
export function parseCharacter(value: unknown): Character | null {
  const result = characterSchema.safeParse(value);
  return result.success ? result.data : null;
}

export const favoriteGenresSchema = z
  .array(z.enum(FAVORITE_GENRES, "Pick genres from the list"))
  .max(FAVORITE_GENRES.length)
  .transform((genres) => [...new Set(genres)]);
