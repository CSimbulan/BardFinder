// Quests: light daily ones (open the app, change your look, say you're going to a show), and
// weekly and monthly ones for going out (check-ins, new venues, buskers). Shared by the server
// (which picks them, works out progress and pays out) and the Profile page.
//
// Periods are Toronto's: a day, a week (Sunday to Saturday, like week streaks) or a calendar
// month. A quest can be claimed once per period.

import { weekOf } from "./check-ins";
import { addDays } from "./toronto-time";

export type Cadence = "DAILY" | "WEEKLY" | "MONTHLY";
export const CADENCES: readonly Cadence[] = ["DAILY", "WEEKLY", "MONTHLY"];

/** How many quests each period gives (the whole daily list; a pick of the others). */
export const QUESTS_PER_PERIOD: Record<Cadence, number> = { DAILY: 3, WEEKLY: 3, MONTHLY: 3 };

/** What a quest counts, over its period (see QuestFacts). */
export type QuestMetric =
  | "opened"
  | "lookChanged"
  | "rsvps"
  | "checkIns"
  | "checkInDays"
  | "checkInWeeks"
  | "newVenues"
  | "buskersSpotted"
  | "genreAdded";

export type Quest = {
  id: string;
  cadence: Cadence;
  icon: string;
  title: string;
  desc: string;
  /** Points paid out (the page calls them XP, as before). */
  xp: number;
  /** Progress needed to claim it. */
  goal: number;
  metric: QuestMetric;
};

// prettier-ignore
export const QUESTS: readonly Quest[] = [
  // Daily: small things, every day.
  { id: "daily_open", cadence: "DAILY", icon: "👋", title: "Drop By", desc: "Open BardFinder today", xp: 10, goal: 1, metric: "opened" },
  { id: "daily_outfit", cadence: "DAILY", icon: "👕", title: "Change Your Outfit", desc: "Put on, take off or buy some gear", xp: 15, goal: 1, metric: "lookChanged" },
  { id: "daily_rsvp", cadence: "DAILY", icon: "📅", title: "Plan a Night Out", desc: "Say you're going to a show", xp: 15, goal: 1, metric: "rsvps" },
  // Weekly: going out.
  { id: "week_two_shows", cadence: "WEEKLY", icon: "📍", title: "Two Shows", desc: "Check in at 2 shows this week", xp: 80, goal: 2, metric: "checkIns" },
  { id: "week_two_nights", cadence: "WEEKLY", icon: "🌙", title: "Two Nights Out", desc: "Check in on 2 different days this week", xp: 90, goal: 2, metric: "checkInDays" },
  { id: "week_new_venue", cadence: "WEEKLY", icon: "🗺️", title: "New Venue", desc: "Check in at a venue you've never been to", xp: 60, goal: 1, metric: "newVenues" },
  { id: "week_rsvp_three", cadence: "WEEKLY", icon: "🎟️", title: "RSVP to 3 Shows", desc: "Say you're going to 3 shows this week", xp: 40, goal: 3, metric: "rsvps" },
  { id: "week_busker", cadence: "WEEKLY", icon: "🎸", title: "Spot a Busker", desc: "Drop a pin on a live street musician", xp: 40, goal: 1, metric: "buskersSpotted" },
  { id: "week_genre", cadence: "WEEKLY", icon: "🎤", title: "Update Your Profile", desc: "Add a genre to your favourites", xp: 20, goal: 1, metric: "genreAdded" },
  // Monthly: the big ones.
  { id: "month_five_shows", cadence: "MONTHLY", icon: "🏆", title: "Five Shows", desc: "Check in at 5 shows this month", xp: 200, goal: 5, metric: "checkIns" },
  { id: "month_new_venues", cadence: "MONTHLY", icon: "🧭", title: "Explorer", desc: "Check in at 3 venues you've never been to", xp: 150, goal: 3, metric: "newVenues" },
  { id: "month_every_week", cadence: "MONTHLY", icon: "🔥", title: "Every Week", desc: "Check in during 4 different weeks this month", xp: 250, goal: 4, metric: "checkInWeeks" },
  { id: "month_buskers", cadence: "MONTHLY", icon: "🎶", title: "Street Scout", desc: "Spot 3 buskers this month", xp: 120, goal: 3, metric: "buskersSpotted" },
];

export const questById = (id: string): Quest | undefined => QUESTS.find((q) => q.id === id);

/** The first day of the period `day` is in. */
export function periodStart(cadence: Cadence, day: string): string {
  if (cadence === "DAILY") return day;
  if (cadence === "WEEKLY") return weekOf(day);
  return `${day.slice(0, 8)}01`;
}

/** The first day of the next period (the period runs up to, not including, this day). */
export function periodEnd(cadence: Cadence, day: string): string {
  if (cadence === "DAILY") return addDays(day, 1);
  if (cadence === "WEEKLY") return addDays(weekOf(day), 7);
  const [y, m] = day.split("-").map(Number);
  const next = new Date(Date.UTC(y!, m!, 1));
  return next.toISOString().slice(0, 10);
}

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
 * The player's quests for the period `day` is in: the same all period (refreshing doesn't reroll
 * them), a new pick each period, different for each player.
 */
export function pickQuests(cadence: Cadence, userId: string, day: string): Quest[] {
  const pool = QUESTS.filter((q) => q.cadence === cadence);
  const random = seededRandom(hash(`${userId}|${cadence}|${periodStart(cadence, day)}`));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  // Daily quests keep their order; the others are a shuffled pick.
  return cadence === "DAILY"
    ? QUESTS.filter((q) => q.cadence === "DAILY").slice(0, QUESTS_PER_PERIOD.DAILY)
    : pool.slice(0, QUESTS_PER_PERIOD[cadence]);
}

/** What the server has recorded about the player over one period. */
export type QuestFacts = {
  /** Check-ins in the period. */
  checkIns: number;
  /** Toronto days in the period with a check-in. */
  checkInDays: readonly string[];
  /** Venues checked in at in the period that they'd never checked in at before it. */
  newVenues: number;
  /** Shows they said they're going to in the period (and still are). */
  rsvps: number;
  /** Buskers they spotted in the period. */
  buskersSpotted: number;
  /** Whether they added a favourite genre in the period. */
  genreAdded: boolean;
  /** Whether they changed their look (gear or character) in the period. */
  lookChanged: boolean;
};

/** How far along a quest is, from 0 to its goal. */
export function questProgress(quest: Quest, facts: QuestFacts): number {
  const value: Record<QuestMetric, number> = {
    // Seeing your quests means you opened the app.
    opened: 1,
    lookChanged: facts.lookChanged ? 1 : 0,
    rsvps: facts.rsvps,
    checkIns: facts.checkIns,
    checkInDays: new Set(facts.checkInDays).size,
    checkInWeeks: new Set(facts.checkInDays.map(weekOf)).size,
    newVenues: facts.newVenues,
    buskersSpotted: facts.buskersSpotted,
    genreAdded: facts.genreAdded ? 1 : 0,
  };
  return Math.min(value[quest.metric], quest.goal);
}
