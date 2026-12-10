// Words for who's going to a show, short enough for the chips on show cards.

/** The steps the crowd count rounds down to once it's 5 or more: "5+ going", "100+ going". */
const CROWD_STEPS = [1000, 500, 250, 100, 50, 25, 10, 5];

/** "Christopher" → "Chr": a friend's name on a card, where several have to fit. */
export function shortName(name: string): string {
  const trimmed = name.trim();
  return trimmed.slice(0, 3);
}

/**
 * Friends going, for the friends chip: one friend by name ("Christo…" past 8 letters), two or three
 * as short names ("Chr, Ann, Bob"), more as two and a count ("Chr, Ann +3"). Empty if none.
 */
export function friendsSummary(names: string[]): string {
  if (!names.length) return "";
  if (names.length === 1) {
    const [name] = names;
    return name.length > 8 ? `${name.slice(0, 7)}…` : name;
  }
  if (names.length <= 3) return names.map(shortName).join(", ");
  return `${names.slice(0, 2).map(shortName).join(", ")} +${names.length - 2}`;
}

/** "1 friend going", "5 friends going": for screen readers and the list's heading. */
export const friendsGoingText = (count: number) =>
  `${count} ${count === 1 ? "friend" : "friends"} going`;

/**
 * Everyone going, kept general: the exact number under 5 ("3 going"), then rounded down to a step
 * ("5+ going", "100+ going"). Null when no one else is going (just you, or nobody).
 */
export function crowdLabel(
  goingCount: number,
  isGoing: boolean,
): { short: string; full: string } | null {
  if (goingCount <= 0 || (isGoing && goingCount === 1)) return null;
  if (goingCount < 5) {
    return {
      short: `${goingCount} going`,
      full: `${goingCount} ${goingCount === 1 ? "person is" : "people are"} going`,
    };
  }
  const step = CROWD_STEPS.find((s) => goingCount >= s) ?? 5;
  return { short: `${step}+ going`, full: `${step}+ people are going` };
}
