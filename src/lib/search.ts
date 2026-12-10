// Search limits, shared by the Search page and the API.

/** The longest search text. */
export const SEARCH_TEXT_MAX = 60;
/** The most results of each kind. */
export const SEARCH_VENUES_MAX = 20;
export const SEARCH_EVENTS_MAX = 20;
export const SEARCH_ARTISTS_MAX = 10;

/** Recommendations on an empty Search page: how many of each, from the next this-many days. */
export const SUGGESTED_PER_KIND = 3;
export const SUGGESTION_DAYS = 7;

/**
 * Order recommended shows: ones in the player's favourite genres first, then the most people
 * going, then the soonest.
 */
export function rankSuggestedShows<T extends { genres: string[]; going: number; startsAt: Date }>(
  shows: T[],
  favoriteGenres: string[],
): T[] {
  const liked = (show: T) => (show.genres.some((g) => favoriteGenres.includes(g)) ? 1 : 0);
  return [...shows].sort(
    (a, b) =>
      liked(b) - liked(a) || b.going - a.going || a.startsAt.getTime() - b.startsAt.getTime(),
  );
}
