// What the server has recorded about a player, for quests and streaks. Framework-free.

import { periodEnd, periodStart, type Cadence, type QuestFacts } from "../../lib/quests";
import { addDays, dayAsDate, torontoTime } from "../../lib/toronto-time";
import type { Tx } from "../db/client";
import { db } from "../db/client";
import { VISIBLE_VENUE } from "../venues/queries";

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

/** Everything a quest's progress comes from, over the `cadence` period `today` is in. */
export async function questFacts(
  userId: string,
  cadence: Cadence,
  today: string,
  client: Tx = db(),
): Promise<QuestFacts> {
  const first = periodStart(cadence, today);
  const next = periodEnd(cadence, today);
  const days = { gte: dayAsDate(first), lt: dayAsDate(next) };
  const moments = { gte: torontoTime(first, "00:00"), lt: torontoTime(next, "00:00") };
  const within = (at: Date | null | undefined) => !!at && at >= moments.gte && at < moments.lt;

  const [checkIns, rsvps, profile, buskersSpotted] = await Promise.all([
    client.checkIn.findMany({ where: { userId, day: days }, select: { venueId: true, day: true } }),
    client.rsvp.count({
      where: { userId, createdAt: moments, event: { status: "ACTIVE", venue: VISIBLE_VENUE } },
    }),
    client.profile.findUnique({
      where: { userId },
      select: { genresGrewAt: true, lookChangedAt: true },
    }),
    client.buskerSighting.count({ where: { userId, createdAt: moments } }),
  ]);
  const venues = [...new Set(checkIns.map((c) => c.venueId))];
  const visitedBefore = venues.length
    ? await client.checkIn.findMany({
        where: { userId, venueId: { in: venues }, day: { lt: dayAsDate(first) } },
        select: { venueId: true },
        distinct: ["venueId"],
      })
    : [];
  return {
    checkIns: checkIns.length,
    checkInDays: [...new Set(checkIns.map((c) => dayOf(c.day)))],
    newVenues: venues.length - visitedBefore.length,
    rsvps,
    buskersSpotted,
    genreAdded: within(profile?.genresGrewAt),
    lookChanged: within(profile?.lookChangedAt),
  };
}
