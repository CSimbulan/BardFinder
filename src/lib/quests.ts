// Daily quests: three a day per player, picked from the quests the server can check. Shared by
// the server (which picks them, works out progress and pays out) and the Profile page.
//
// From the old app's list, "Leave a Venue Tip", "Explore a New Genre" and "Tell a Friend" are
// gone, as nothing records them.

import { dayStreak } from "./check-ins";
import { addDays } from "./toronto-time";

export const QUESTS_PER_DAY = 3;

export type QuestId =
  | "checkin_tonight"
  | "rsvp_two"
  | "visit_new_venue"
  | "checkin_3_days"
  | "add_genre"
  | "spot_busker";

export type Quest = {
  id: QuestId;
  icon: string;
  title: string;
  desc: string;
  /** Points paid out (the page calls them XP, as before). */
  xp: number;
  /** Progress needed to claim it. */
  goal: number;
};

// prettier-ignore
export const QUESTS: readonly Quest[] = [
  { id: "checkin_tonight", icon: "📍", title: "Check In Tonight", desc: "Check in at any venue tonight", xp: 50, goal: 1 },
  { id: "rsvp_two", icon: "📅", title: "RSVP to 2 Shows", desc: "Save two upcoming shows to your calendar", xp: 30, goal: 2 },
  { id: "visit_new_venue", icon: "🗺️", title: "New Venue", desc: "Check in at a venue you've never visited", xp: 60, goal: 1 },
  { id: "checkin_3_days", icon: "🔥", title: "3-Day Streak", desc: "Check in 3 days in a row", xp: 100, goal: 3 },
  { id: "add_genre", icon: "🎤", title: "Update Your Profile", desc: "Add a genre to your favourites", xp: 10, goal: 1 },
  { id: "spot_busker", icon: "🎸", title: "Spot a Busker", desc: "Drop a pin on a live street musician", xp: 40, goal: 1 },
];

export const questById = (id: string): Quest | undefined => QUESTS.find((q) => q.id === id);

/** 32-bit FNV-1a hash of a string. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A small seeded random number generator (mulberry32), returning numbers in [0, 1). */
function seededRandom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The player's quests for `day`: the same three all day (refreshing doesn't reroll them), a new
 * pick each day, different for each player.
 */
export function dailyQuests(userId: string, day: string): Quest[] {
  const random = seededRandom(hash(`${userId}|${day}`));
  const pool = [...QUESTS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, QUESTS_PER_DAY);
}

/** What the server knows about the player's day, which is all a quest's progress comes from. */
export type QuestFacts = {
  /** Toronto days with a check-in, recent ones at least (for the 3-day streak). */
  checkInDays: readonly string[];
  /** Venues checked in at today that they'd never checked in at before today. */
  newVenuesToday: number;
  /** Shows they said they're going to today and still are. */
  rsvpsToday: number;
  /** Whether they added a favourite genre today. */
  genreAddedToday: boolean;
  /** Buskers they spotted today (pins they dropped, or added their sighting to). */
  buskersSpottedToday: number;
};

/** How far along a quest is today, from 0 to its goal. */
export function questProgress(quest: Quest, facts: QuestFacts, today: string): number {
  const checkedInToday = facts.checkInDays.includes(today);
  let progress: number;
  switch (quest.id) {
    case "checkin_tonight":
      progress = checkedInToday ? 1 : 0;
      break;
    case "rsvp_two":
      progress = facts.rsvpsToday;
      break;
    case "visit_new_venue":
      progress = facts.newVenuesToday;
      break;
    case "checkin_3_days":
      // A streak has to include today to count; until then, show the run up to yesterday.
      progress = checkedInToday
        ? dayStreak(facts.checkInDays, today)
        : Math.min(dayStreak(facts.checkInDays, addDays(today, -1)), quest.goal - 1);
      break;
    case "add_genre":
      progress = facts.genreAddedToday ? 1 : 0;
      break;
    case "spot_busker":
      progress = facts.buskersSpottedToday;
      break;
  }
  return Math.min(progress, quest.goal);
}
