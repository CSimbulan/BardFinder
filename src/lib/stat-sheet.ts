// The Stat Sheet's numbers, worked out from a player's check-ins.

export type StatCheckIn = {
  /** Toronto date, YYYY-MM-DD. */
  day: string;
  venueId: string;
  genres: string[];
  startsAt: Date | null;
  endsAt: Date | null;
};

export type StatSheet = {
  since: string | null;
  gigs: number;
  venues: number;
  genres: { genre: string; count: number }[];
  hours: number;
  months: { month: string; count: number }[];
};

/** A show with no end time counts as this many hours. */
const DEFAULT_HOURS = 3;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function statSheet(checkIns: StatCheckIn[], today: string, monthsShown = 9): StatSheet {
  const genreCounts = new Map<string, number>();
  let hours = 0;
  for (const c of checkIns) {
    for (const g of new Set(c.genres)) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    const span =
      c.startsAt && c.endsAt ? (c.endsAt.getTime() - c.startsAt.getTime()) / 3_600_000 : 0;
    hours += span > 0 && span < 12 ? span : DEFAULT_HOURS;
  }
  const [y, m] = today.split("-").map(Number);
  const months = Array.from({ length: monthsShown }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (monthsShown - 1 - i), 1));
    const key = d.toISOString().slice(0, 7);
    return {
      month: MONTHS[d.getUTCMonth()],
      count: checkIns.filter((c) => c.day.startsWith(key)).length,
    };
  });
  const days = checkIns.map((c) => c.day).sort();
  return {
    since: days[0] ?? null,
    gigs: checkIns.length,
    venues: new Set(checkIns.map((c) => c.venueId)).size,
    genres: [...genreCounts]
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre)),
    hours: Math.round(hours),
    months,
  };
}
