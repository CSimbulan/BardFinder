// Friends: players add each other by friend code, and the other player accepts. Friends see each
// other's player name, character, level, achievements and the shows they're going to; never
// their location or check-ins.

/** Friend requests one player can send in a Toronto day. */
export const FRIEND_REQUESTS_PER_DAY = 20;
/** Friend-code lookups one player can make in an hour (codes are short, so guessing is slow). */
export const CODE_LOOKUPS_PER_HOUR = 30;
/** Upcoming shows a friend's profile lists. */
export const FRIEND_SHOWS = 20;

/** A friend code as typed ("abc 234", "abc-234") in the stored form ("ABC234"), or null. */
export function normaliseFriendCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code) ? code : null;
}

/** The key one pair of players shares, whichever of them asked. */
export const pairKey = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);
