// Levels and trophies, both earned by check-ins at shows ("shows attended"). Shared by the
// server (which stores the level, so a level-up can be noticed) and the pages that show them.

export const SHOWS_PER_LEVEL = 5;

/** The level after `checkIns` check-ins: 1 to start, then one more every 5. */
export function levelFor(checkIns: number): number {
  return Math.floor(Math.max(0, checkIns) / SHOWS_PER_LEVEL) + 1;
}

export type Achievement = {
  type: string;
  title: string;
  desc: string;
  /** Check-ins needed. */
  req: number;
  icon: string;
  color: string;
};

// prettier-ignore
export const ACHIEVEMENTS: readonly Achievement[] = [
  { type: "first_show", title: "First Gig", desc: "Attend your first show", req: 1, icon: "🎵", color: "#22d3ee" },
  { type: "encore", title: "Encore!", desc: "Attend 3 shows", req: 3, icon: "🔥", color: "#f59e0b" },
  { type: "headliner", title: "Headliner", desc: "Attend 5 shows", req: 5, icon: "🎤", color: "#a855f7" },
  { type: "superfan", title: "Superfan", desc: "Attend 10 shows", req: 10, icon: "⭐", color: "#fbbf24" },
  { type: "local_legend", title: "Local Legend", desc: "Attend 25 shows", req: 25, icon: "🏆", color: "#ec4899" },
  { type: "music_maven", title: "Music Maven", desc: "Attend 50 shows", req: 50, icon: "👑", color: "#22c55e" },
];

/** The trophies earned after `checkIns` check-ins. */
export function earnedAchievements(checkIns: number): Achievement[] {
  return ACHIEVEMENTS.filter((a) => checkIns >= a.req);
}
