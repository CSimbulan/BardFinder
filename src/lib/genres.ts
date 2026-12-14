// The one genre list: what a player picks as favourites, and what a show, band, busker or venue
// can be. Discover matches shows to favourites by these ids, so every picker uses this list.
// Ids are stored as they are here (lowercase); `label` is what's shown.

// prettier-ignore
export const GENRES = [
  { id: "rock", label: "Rock", emoji: "🎸", color: "#ef4444" },
  { id: "pop", label: "Pop", emoji: "✨", color: "#f472b6" },
  { id: "jazz", label: "Jazz", emoji: "🎷", color: "#f59e0b" },
  { id: "blues", label: "Blues", emoji: "🎺", color: "#3b82f6" },
  { id: "country", label: "Country", emoji: "🤠", color: "#d97706" },
  { id: "electronic", label: "Electronic", emoji: "🎧", color: "#a855f7" },
  { id: "hip_hop", label: "Hip Hop", emoji: "🎤", color: "#f97316" },
  { id: "reggae", label: "Reggae", emoji: "🌿", color: "#22c55e" },
  { id: "folk", label: "Folk", emoji: "🪕", color: "#84cc16" },
  { id: "classical", label: "Classical", emoji: "🎼", color: "#e879f9" },
  { id: "indie", label: "Indie", emoji: "🎻", color: "#22d3ee" },
  { id: "punk", label: "Punk", emoji: "🤘", color: "#ec4899" },
  { id: "metal", label: "Metal", emoji: "🔥", color: "#6b7280" },
  { id: "r&b", label: "R&B", emoji: "💜", color: "#8b5cf6" },
  { id: "alternative", label: "Alternative", emoji: "🌀", color: "#14b8a6" },
  { id: "indie_rock", label: "Indie Rock", emoji: "📻", color: "#06b6d4" },
  { id: "dream_pop", label: "Dream Pop", emoji: "☁️", color: "#c084fc" },
  { id: "shoegaze", label: "Shoegaze", emoji: "👟", color: "#6366f1" },
  { id: "ambient", label: "Ambient", emoji: "🌙", color: "#64748b" },
  { id: "house", label: "House", emoji: "🏠", color: "#eab308" },
  { id: "techno", label: "Techno", emoji: "🤖", color: "#0ea5e9" },
  { id: "lo_fi", label: "Lo-Fi", emoji: "📼", color: "#a78bfa" },
  { id: "afrobeats", label: "Afrobeats", emoji: "🥁", color: "#f59e0b" },
  { id: "soul", label: "Soul", emoji: "💫", color: "#fb923c" },
  { id: "funk", label: "Funk", emoji: "🕺", color: "#d946ef" },
  { id: "trap", label: "Trap", emoji: "🔊", color: "#ef4444" },
  { id: "math_rock", label: "Math Rock", emoji: "🧮", color: "#0ea5e9" },
  { id: "prog_metal", label: "Prog Metal", emoji: "⚡", color: "#475569" },
] as const;

export type GenreId = (typeof GENRES)[number]["id"];

/** The genre ids, in the list's order (for validation and pickers). */
export const GENRE_IDS = GENRES.map((g) => g.id) as [GenreId, ...GenreId[]];

/** A stored genre as its listed id ("Hip Hop", "HIP_HOP" → "hip_hop"), or null if it isn't listed. */
export function genreId(genre: string): GenreId | null {
  const key = genre
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return GENRE_IDS.find((id) => id === key) ?? null;
}

/** A genre's label, emoji and colour, or undefined for one that isn't in the list. */
export const genreInfo = (genre: string) => {
  const id = genreId(genre);
  return id ? GENRES.find((g) => g.id === id) : undefined;
};

/**
 * What to show for a genre: "hip_hop" → "Hip Hop", "r&b" → "R&B". A genre that isn't listed
 * (one an artist typed in) is shown as typed, with underscores as spaces.
 */
export const genreLabel = (genre: string) => genreInfo(genre)?.label ?? genre.replace(/_/g, " ");
