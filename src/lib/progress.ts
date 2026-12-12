// Levels and trophies, both earned by check-ins at shows ("shows attended"). Shared by the
// server (which stores the level, so a level-up can be noticed) and the pages that show them.

export const SHOWS_PER_LEVEL = 5;

/** XP: every check-in and every finished quest adds some; a level is every XP_PER_LEVEL. */
export const XP_PER_LEVEL = 500;
/** A check-in's XP: five shows still make a level. */
export const CHECKIN_XP = XP_PER_LEVEL / SHOWS_PER_LEVEL;

/** The level with this much XP: 1 to start, then one more every XP_PER_LEVEL. */
export function levelForXp(xp: number): number {
  return Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1;
}

/** XP into the current level, 0 to XP_PER_LEVEL - 1. */
export const xpInLevel = (xp: number) => Math.max(0, xp) % XP_PER_LEVEL;

/** The level after `checkIns` check-ins alone: 1 to start, then one more every 5. */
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
  { type: "first_show", title: "First Gig", desc: "Attend your first show", req: 1, icon: "🎵", color: "#2f6584" },
  { type: "encore", title: "Encore!", desc: "Attend 3 shows", req: 3, icon: "🔥", color: "#a2541f" },
  { type: "headliner", title: "Headliner", desc: "Attend 5 shows", req: 5, icon: "🎤", color: "#5a4a94" },
  { type: "superfan", title: "Superfan", desc: "Attend 10 shows", req: 10, icon: "⭐", color: "#8a6410" },
  { type: "local_legend", title: "Local Legend", desc: "Attend 25 shows", req: 25, icon: "🏆", color: "#a8436b" },
  { type: "music_maven", title: "Music Maven", desc: "Attend 50 shows", req: 50, icon: "👑", color: "#2f7048" },
];

/** The trophies earned after `checkIns` check-ins. */
export function earnedAchievements(checkIns: number): Achievement[] {
  return ACHIEVEMENTS.filter((a) => checkIns >= a.req);
}
