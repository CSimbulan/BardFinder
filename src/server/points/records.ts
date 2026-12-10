// What the server has recorded about a player's day, for quests and streaks. Framework-free.

import type { QuestFacts } from "../../lib/quests";
import { addDays, dayAsDate } from "../../lib/toronto-time";
import type { Tx } from "../db/client";
import { db } from "../db/client";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";

/** A Postgres `date` back to "YYYY-MM-DD". */
export const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/** Weeks of check-in history that streaks look back over (a little over a year). */
const HISTORY_DAYS = 7 * 53;

/** The Toronto days (newest first) they checked in on, over the last year. */
export async function checkInDays(userId: string, today: string, client: Tx = db()) {
  const rows = await client.checkIn.findMany({
    where: { userId, day: { gte: dayAsDate(addDays(today, -HISTORY_DAYS)) } },
    select: { day: true },
    distinct: ["day"],
    orderBy: { day: "desc" },
  });
  return rows.map((row) => dayOf(row.day));
}

/** Everything a quest's progress comes from, for `today`. */
export async function questFacts(userId: string, today: string, client: Tx = db()) {
  const [days, todays, rsvpsToday, profile, buskersSpottedToday] = await Promise.all([
    checkInDays(userId, today, client),
    client.checkIn.findMany({
      where: { userId, day: dayAsDate(today) },
      select: { venueId: true },
    }),
    client.rsvp.count({
      where: {
        userId,
        createdAt: torontoDayRange(today),
        event: { status: "ACTIVE", venue: VISIBLE_VENUE },
      },
    }),
    client.profile.findUnique({ where: { userId }, select: { genresGrewAt: true } }),
    client.buskerSighting.count({ where: { userId, createdAt: torontoDayRange(today) } }),
  ]);
  const todayVenues = todays.map((c) => c.venueId);
  const visitedBefore = todayVenues.length
    ? await client.checkIn.findMany({
        where: { userId, venueId: { in: todayVenues }, day: { lt: dayAsDate(today) } },
        select: { venueId: true },
        distinct: ["venueId"],
      })
    : [];
  const grewAt = profile?.genresGrewAt;
  const range = torontoDayRange(today);
  const facts: QuestFacts = {
    checkInDays: days,
    newVenuesToday: todayVenues.length - visitedBefore.length,
    rsvpsToday,
    genreAddedToday: !!grewAt && grewAt >= range.gte && grewAt < range.lt,
    buskersSpottedToday,
  };
  return facts;
}
