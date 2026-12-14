import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  CHECK_INS_PER_DAY,
  GPS_MAX_ACCURACY_M,
  GPS_POINTS,
  GPS_RADIUS_M,
  weekStreak,
} from "../../lib/check-ins";
import { parseCheckInCode } from "../../lib/check-in-code";
import { showIsOn, showTime, showWindow } from "../../lib/events";
import { CHECKIN_XP, levelForXp } from "../../lib/progress";
import {
  periodStart,
  pickQuests,
  questById,
  questProgress,
  type Cadence,
  type Quest,
} from "../../lib/quests";
import { statSheet, type StatSheet } from "../../lib/stat-sheet";
import { dayAsDate, torontoDay } from "../../lib/toronto-time";
import { distanceMeters, venuePoints } from "../../lib/venues";
import { Prisma, type CheckInMethod, type Event, type Venue } from "../../generated/prisma/client";
import { db } from "../db/client";
import { lockProfile } from "../db/locks";
import { notifyLevelUp } from "../notify";
import { checkInDays, questFacts } from "../points/records";
import { VISIBLE_VENUE } from "../venues/queries";
import type { Builder } from "./builder";

/** A player's Stat Sheet, from their check-ins. */
export async function statsFor(userId: string): Promise<StatSheet> {
  const rows = await db().checkIn.findMany({
    where: { userId },
    select: {
      day: true,
      venueId: true,
      event: { select: { genres: true, startsAt: true, endsAt: true } },
    },
  });
  return statSheet(
    rows.map((r) => ({
      day: r.day.toISOString().slice(0, 10),
      venueId: r.venueId,
      genres: r.event?.genres ?? [],
      startsAt: r.event?.startsAt ?? null,
      endsAt: r.event?.endsAt ?? null,
    })),
    torontoDay(),
  );
}
import { badInput, notFound, parse, requireUserId } from "./errors";

// Points: check-ins (the venue's QR code or being there, while a show is on), levels and the coin each new level earns, daily quests
// and streaks. The browser only asks; every rule is checked here. Anything that pays out locks
// the profile row first (lockProfile), so parallel requests can't get past the daily limits.

/** What a check-in earned, for the reward screen. */
type Reward = {
  venueId: string;
  venueName: string;
  method: CheckInMethod;
  points: number;
  previousPoints: number;
  checkInCount: number;
  xp: number;
  previousXp: number;
  previousLevel: number;
  level: number;
  coinsEarned: number;
};

type DailyQuest = Quest & { progress: number; completed: boolean };

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

const alreadyCheckedIn = (venueName: string) =>
  badInput(`You already checked in at ${venueName} today. Come back tomorrow!`);

const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative().finite(),
});

/** "80 m" or "2.4 km". */
const distanceText = (metres: number) =>
  Math.round(metres) < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;

/** Shows at a venue from a day before `now` to a day after, earliest first. */
const showsAround = (venueId: string, now: Date) =>
  db().event.findMany({
    where: {
      venueId,
      status: "ACTIVE",
      startsAt: {
        gte: new Date(now.getTime() - 86_400_000),
        lte: new Date(now.getTime() + 86_400_000),
      },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });

/** The show on at a venue now (from doors, or the start, to the end), or null. */
export async function showOnNow(venueId: string, now = new Date()): Promise<Event | null> {
  return (await showsAround(venueId, now)).find((e) => showIsOn(e, now)) ?? null;
}

/** The show on at the venue now, or an error saying when check-ins open. */
async function requireShowOn(venue: Venue, now = new Date()): Promise<Event> {
  const shows = await showsAround(venue.id, now);
  const on = shows.find((e) => showIsOn(e, now));
  if (on) return on;
  const next = shows.find(
    (e) => showWindow(e).from > now && torontoDay(showWindow(e).from) === torontoDay(now),
  );
  if (next) {
    const opens = next.doorsAt ? "when doors open" : "when the show starts";
    throw badInput(
      `Check-ins at ${venue.name} open at ${showTime(showWindow(next).from)} ${opens}.`,
    );
  }
  throw badInput(`There's no show on at ${venue.name} right now. Check in while a show is on.`);
}

/** Whether a scanned token is the venue's (compared in constant time). */
function tokenMatches(venueToken: string, scanned: string) {
  const a = Buffer.from(venueToken);
  const b = Buffer.from(scanned);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Record a check-in and pay for it: the points, and a coin for each new level. Only while a show
 * is on at the venue; refuses a second check-in at the venue today, and a sixth today anywhere.
 */
export async function recordCheckIn(
  userId: string,
  venue: Venue,
  method: CheckInMethod,
  points: number,
): Promise<Reward> {
  const today = torontoDay();
  const show = await requireShowOn(venue);
  try {
    return await db().$transaction(async (tx) => {
      const profile = await lockProfile(tx, userId);
      if (!profile?.characterCreated) throw badInput("Make your character first");
      const todays = await tx.checkIn.findMany({
        where: { userId, day: dayAsDate(today) },
        select: { venueId: true },
      });
      if (todays.some((c) => c.venueId === venue.id)) throw alreadyCheckedIn(venue.name);
      if (todays.length >= CHECK_INS_PER_DAY) {
        throw badInput(
          `You've checked in ${CHECK_INS_PER_DAY} times today, the most for one day. Come back tomorrow!`,
        );
      }
      const checkIn = await tx.checkIn.create({
        data: {
          userId,
          venueId: venue.id,
          eventId: show.id,
          method,
          day: dayAsDate(today),
          points,
        },
      });
      const checkInCount = await tx.checkIn.count({ where: { userId } });
      const xp = profile.xp + CHECKIN_XP;
      const level = Math.max(levelForXp(xp), profile.level);
      const coinsEarned = level - profile.level;
      await tx.pointEntry.create({
        data: { userId, amount: points, currency: "POINTS", reason: "CHECKIN", refId: checkIn.id },
      });
      if (coinsEarned > 0) {
        await tx.pointEntry.create({
          data: {
            userId,
            amount: coinsEarned,
            currency: "COINS",
            reason: "LEVEL_UP",
            refId: checkIn.id,
          },
        });
        await notifyLevelUp(userId, level, coinsEarned, tx);
      }
      await tx.profile.update({
        where: { userId },
        data: {
          points: { increment: points },
          coins: { increment: coinsEarned },
          xp: { increment: CHECKIN_XP },
          level,
        },
      });
      return {
        venueId: venue.id,
        venueName: venue.name,
        method,
        points,
        previousPoints: profile.points,
        checkInCount,
        xp,
        previousXp: profile.xp,
        previousLevel: profile.level,
        level,
        coinsEarned,
      };
    });
  } catch (err) {
    // Two requests at once for the same venue: the database's unique key catches the second.
    if (isUniqueViolation(err)) throw alreadyCheckedIn(venue.name);
    throw err;
  }
}

/** This period's quests with their progress, for the Profile page and claimQuest. */
async function questsFor(userId: string, cadence: Cadence, today: string): Promise<DailyQuest[]> {
  const picks = pickQuests(cadence, userId, today);
  const [facts, done] = await Promise.all([
    questFacts(userId, cadence, today),
    db().questCompletion.findMany({
      where: { userId, day: dayAsDate(periodStart(cadence, today)) },
      select: { questId: true },
    }),
  ]);
  return picks.map((quest) => ({
    ...quest,
    progress: questProgress(quest, facts),
    completed: done.some((d) => d.questId === quest.id),
  }));
}

/** Adds check-ins, quests and streaks to the schema being built. */
export function addPointsSchema(builder: Builder) {
  const CheckInMethodEnum = builder.enumType("CheckInMethod", {
    values: {
      QR: { value: "QR" },
      GPS: { value: "GPS", description: "By being at the venue." },
    } as const,
  });

  const LocationInput = builder.inputType("LocationInput", {
    description: "Where the player is, as their phone reports it.",
    fields: (t) => ({
      latitude: t.float({ required: true }),
      longitude: t.float({ required: true }),
      accuracy: t.float({ required: true, description: "Metres, as the phone reports it." }),
    }),
  });

  const RewardRef = builder.objectRef<Reward>("CheckInReward").implement({
    description: "What a check-in earned, for the reward screen.",
    fields: (t) => ({
      venueId: t.exposeID("venueId"),
      venueName: t.exposeString("venueName"),
      method: t.field({ type: CheckInMethodEnum, resolve: (r) => r.method }),
      points: t.exposeInt("points", { description: "Points this check-in earned." }),
      previousPoints: t.exposeInt("previousPoints"),
      checkInCount: t.exposeInt("checkInCount", {
        description: "Check-ins so far, this one included.",
      }),
      xp: t.exposeInt("xp", { description: "XP afterwards." }),
      previousXp: t.exposeInt("previousXp"),
      previousLevel: t.exposeInt("previousLevel"),
      level: t.exposeInt("level"),
      coinsEarned: t.exposeInt("coinsEarned", { description: "One for each new level." }),
      me: t.prismaField({
        type: "User",
        description: "The player afterwards (new balances, quests).",
        resolve: (query, _reward, _args, ctx) =>
          db().user.findUniqueOrThrow({ ...query, where: { id: requireUserId(ctx) } }),
      }),
    }),
  });

  const DailyQuestRef = builder.objectRef<DailyQuest>("DailyQuest").implement({
    description: "One of the player's quests for today, this week or this month.",
    fields: (t) => ({
      id: t.exposeID("id"),
      cadence: t.exposeString("cadence", { description: "DAILY, WEEKLY or MONTHLY." }),
      icon: t.exposeString("icon"),
      title: t.exposeString("title"),
      description: t.exposeString("desc"),
      xp: t.exposeInt("xp", { description: "Points it pays." }),
      goal: t.exposeInt("goal"),
      progress: t.exposeInt("progress", { description: "From 0 to goal." }),
      completed: t.exposeBoolean("completed", { description: "Claimed this period." }),
    }),
  });

  const GenreCountRef = builder
    .objectRef<{ genre: string; count: number }>("GenreCount")
    .implement({
      fields: (t) => ({ genre: t.exposeString("genre"), count: t.exposeInt("count") }),
    });
  const MonthCountRef = builder
    .objectRef<{ month: string; count: number }>("MonthCount")
    .implement({
      fields: (t) => ({
        month: t.exposeString("month", { description: "Three letters, e.g. NOV." }),
        count: t.exposeInt("count"),
      }),
    });
  const StatSheetRef = builder.objectRef<StatSheet>("StatSheet").implement({
    description: "The Stat Sheet: what the player's check-ins add up to.",
    fields: (t) => ({
      since: t.exposeString("since", { nullable: true, description: "First check-in day." }),
      gigs: t.exposeInt("gigs"),
      venues: t.exposeInt("venues"),
      hours: t.exposeInt("hours"),
      genres: t.field({ type: [GenreCountRef], resolve: (s) => s.genres }),
      months: t.field({
        type: [MonthCountRef],
        description: "Gigs in each of the last nine months, oldest first.",
        resolve: (s) => s.months,
      }),
    }),
  });

  builder.prismaObjectFields("Profile", (t) => ({
    stats: t.field({
      type: StatSheetRef,
      description: "The Stat Sheet, from their check-ins.",
      resolve: (profile) => statsFor(profile.userId),
    }),
    weekStreak: t.int({
      description: "Weeks in a row with a check-in (this week, or last week while this has none).",
      resolve: async (profile) => {
        const today = torontoDay();
        return weekStreak(await checkInDays(profile.userId, today), today);
      },
    }),
  }));

  builder.prismaObjectFields("Venue", (t) => ({
    showOnNow: t.prismaField({
      type: "Event",
      nullable: true,
      description: "The show on here now (doors to end): check-ins are open while there is one.",
      resolve: async (query, venue) => {
        const show = await showOnNow(venue.id);
        return show ? db().event.findUnique({ ...query, where: { id: show.id } }) : null;
      },
    }),
    myCheckIns: t.int({
      description: "How many times the signed-in player has checked in here (0 when signed out).",
      resolve: (venue, _args, ctx) =>
        ctx.userId ? db().checkIn.count({ where: { userId: ctx.userId, venueId: venue.id } }) : 0,
    }),
  }));

  builder.prismaObjectFields("User", (t) => ({
    dailyQuests: t.field({
      type: [DailyQuestRef],
      description: "Today's quests (Toronto's date) and how far along each is.",
      resolve: (user) => questsFor(user.id, "DAILY", torontoDay()),
    }),
    weeklyQuests: t.field({
      type: [DailyQuestRef],
      description: "This week's quests (Sunday to Saturday, Toronto) and how far along each is.",
      resolve: (user) => questsFor(user.id, "WEEKLY", torontoDay()),
    }),
    monthlyQuests: t.field({
      type: [DailyQuestRef],
      description: "This month's quests (Toronto) and how far along each is.",
      resolve: (user) => questsFor(user.id, "MONTHLY", torontoDay()),
    }),
    venuesCheckedInToday: t.idList({
      description: "Venues they've checked in at today (Toronto's date).",
      resolve: async (user) => {
        const rows = await db().checkIn.findMany({
          where: { userId: user.id, day: dayAsDate(torontoDay()) },
          select: { venueId: true },
        });
        return rows.map((r) => r.venueId);
      },
    }),
  }));

  builder.mutationFields((t) => ({
    checkInWithCode: t.field({
      type: RewardRef,
      description:
        "Check in by scanning the venue's printed QR code while a show is on there. Earns the venue's points.",
      args: { code: t.arg.string({ required: true }) },
      resolve: async (_root, { code }, ctx) => {
        const userId = requireUserId(ctx);
        const scanned = parseCheckInCode(code.trim());
        if (!scanned) throw badInput("That's not a BardFinder check-in code");
        const venue = await db().venue.findFirst({
          where: { id: scanned.venueId, ...VISIBLE_VENUE },
        });
        if (!venue || !tokenMatches(venue.qrToken, scanned.token)) {
          throw badInput(
            "This check-in code isn't valid anymore. Ask the venue for the current one.",
          );
        }
        return recordCheckIn(userId, venue, "QR", venuePoints(venue));
      },
    }),

    checkInByLocation: t.field({
      type: RewardRef,
      description: `Check in by being within ${GPS_RADIUS_M} m of the venue while a show is on. Earns ${GPS_POINTS} points.`,
      args: {
        venueId: t.arg.id({ required: true }),
        location: t.arg({ type: LocationInput, required: true }),
      },
      resolve: async (_root, { venueId, location }, ctx) => {
        const userId = requireUserId(ctx);
        const where = parse(locationSchema, location);
        const venue = await db().venue.findFirst({
          where: { id: String(venueId), ...VISIBLE_VENUE },
        });
        if (!venue) throw notFound("Venue");
        if (where.accuracy > GPS_MAX_ACCURACY_M) {
          throw badInput(
            `Your location is only accurate to about ${distanceText(where.accuracy)}. Try again in a moment, or scan the venue's QR code.`,
          );
        }
        const distance = distanceMeters(where, venue);
        if (distance > GPS_RADIUS_M) {
          throw badInput(
            `You're about ${distanceText(distance)} from ${venue.name}. Get within ${GPS_RADIUS_M} m to check in.`,
          );
        }
        return recordCheckIn(userId, venue, "GPS", GPS_POINTS);
      },
    }),

    claimQuest: t.prismaField({
      type: "User",
      description:
        "Collect a finished quest's points (once per day, week or month, as the quest says).",
      args: { questId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { questId }, ctx) => {
        const userId = requireUserId(ctx);
        const today = torontoDay();
        const quest = questById(String(questId));
        if (!quest || !pickQuests(quest.cadence, userId, today).some((q) => q.id === quest.id)) {
          throw badInput("That isn't one of your quests right now");
        }
        const period = { DAILY: "today", WEEKLY: "this week", MONTHLY: "this month" }[
          quest.cadence
        ];
        const day = dayAsDate(periodStart(quest.cadence, today));
        const done = badInput(`You already completed this quest ${period}`);
        try {
          await db().$transaction(async (tx) => {
            const profile = await lockProfile(tx, userId);
            if (!profile) throw notFound("Profile");
            const claimed = await tx.questCompletion.count({
              where: { userId, questId: quest.id, day },
            });
            if (claimed) throw done;
            const facts = await questFacts(userId, quest.cadence, today, tx);
            if (questProgress(quest, facts) < quest.goal) {
              throw badInput(`Not done yet: ${quest.desc.toLowerCase()}`);
            }
            const completion = await tx.questCompletion.create({
              data: { userId, questId: quest.id, day, points: quest.xp },
            });
            await tx.pointEntry.create({
              data: {
                userId,
                amount: quest.xp,
                currency: "POINTS",
                reason: "QUEST",
                refId: completion.id,
              },
            });
            // A quest pays its number twice over: that much XP and that many store points.
            const level = Math.max(levelForXp(profile.xp + quest.xp), profile.level);
            const coinsEarned = level - profile.level;
            if (coinsEarned > 0) {
              await tx.pointEntry.create({
                data: {
                  userId,
                  amount: coinsEarned,
                  currency: "COINS",
                  reason: "LEVEL_UP",
                  refId: completion.id,
                },
              });
              await notifyLevelUp(userId, level, coinsEarned, tx);
            }
            await tx.profile.update({
              where: { userId },
              data: {
                points: { increment: quest.xp },
                xp: { increment: quest.xp },
                coins: { increment: coinsEarned },
                level,
              },
            });
          });
        } catch (err) {
          if (isUniqueViolation(err)) throw done;
          throw err;
        }
        return db().user.findUniqueOrThrow({ ...query, where: { id: userId } });
      },
    }),
  }));

  return { StatSheetRef };
}

export type PointsTypes = ReturnType<typeof addPointsSchema>;
