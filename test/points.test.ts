import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { checkInCode } from "../src/lib/check-in-code";
import { periodStart } from "../src/lib/quests";
import { addDays, dayAsDate, torontoDay } from "../src/lib/toronto-time";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues, seedSampleEvents } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { questFacts } from "../src/server/points/records";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Check-ins, levels, coins, daily quests and streaks, run through the real schema against a
// throwaway Postgres with the hand-picked venues. Players are dev sign-in accounts with a character.

async function run(source: string, variableValues: Record<string, unknown>, userId: string | null) {
  return (await graphql({
    schema,
    source,
    variableValues,
    contextValue: createContext(userId),
    // The tests read results field by field and check them with expect().
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as ExecutionResult<Record<string, any>>;
}

async function ok(source: string, variables: Record<string, unknown>, userId: string | null) {
  const result = await run(source, variables, userId);
  expect(result.errors).toBeUndefined();
  return result.data!;
}

async function refused(source: string, variables: Record<string, unknown>, userId: string | null) {
  const result = await run(source, variables, userId);
  expect(result.errors).toHaveLength(1);
  return { message: result.errors![0]!.message, code: result.errors![0]!.extensions.code };
}

/** A dev account that has made its character. */
async function newPlayer(name: string) {
  const { uid } = await recordSignIn(`${name}@example.com`, "dev");
  await db().profile.update({ where: { userId: uid }, data: { characterCreated: true } });
  return uid;
}

const profileOf = (userId: string) => db().profile.findUniqueOrThrow({ where: { userId } });
const ledgerOf = (userId: string) =>
  db().pointEntry.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });

/** The printed code for a venue. */
async function codeFor(venueId: string) {
  const venue = await db().venue.findUniqueOrThrow({ where: { id: venueId } });
  return checkInCode(venue.id, venue.qrToken);
}

/** A check-in on an earlier day, written straight to the database. */
/** An earlier check-in, with the XP it earned (100). */
const pastCheckIn = async (userId: string, venueId: string, daysAgo: number) => {
  await db().profile.update({ where: { userId }, data: { xp: { increment: 100 } } });
  return db().checkIn.create({
    data: {
      userId,
      venueId,
      method: "QR",
      points: 10,
      day: dayAsDate(addDays(torontoDay(), -daysAgo)),
    },
  });
};

/** The player drops a pin on a busker today (the "Spot a Busker" quest). */
async function spotABusker(userId: string) {
  const pin = await db().buskerPin.create({
    data: {
      kind: "SPOTTED",
      postedById: userId,
      genre: "folk",
      latitude: 43.6561,
      longitude: -79.3802,
      expiresAt: new Date(Date.now() + 3_600_000),
    },
  });
  await db().buskerSighting.create({ data: { pinId: pin.id, userId } });
}

// The Horseshoe Tavern (v1): a bar with 25 points of its own.
const HORSESHOE = { latitude: 43.6490702, longitude: -79.3958951 };
/** Metres north of the Horseshoe. */
const north = (metres: number) => ({
  ...HORSESHOE,
  latitude: HORSESHOE.latitude + metres / 111_320,
});

const HOUR = 3_600_000;

/** A show at a venue, with doors and end times relative to now (in hours). */
const showAt = (
  venueId: string,
  doors: number,
  start: number,
  end: number | null,
  title = "Live",
) =>
  db().event.create({
    data: {
      source: "SAMPLE",
      title,
      artistName: title,
      venueId,
      doorsAt: new Date(Date.now() + doors * HOUR),
      startsAt: new Date(Date.now() + start * HOUR),
      endsAt: end === null ? null : new Date(Date.now() + end * HOUR),
    },
  });

const VENUES = ["v1", "v2", "v3", "v4", "v5", "v6"];

const REWARD = `venueId venueName method points previousPoints checkInCount previousLevel level
  coinsEarned me { profile { points coins level checkInCount } venuesCheckedInToday }`;
const BY_CODE = `mutation ($code: String!) { checkInWithCode(code: $code) { ${REWARD} } }`;
const BY_LOCATION = `mutation ($venueId: ID!, $location: LocationInput!) {
  checkInByLocation(venueId: $venueId, location: $location) { ${REWARD} }
}`;
const QUEST_FIELDS = `id cadence title xp goal progress completed`;
const QUESTS_QUERY = `{ me { dailyQuests { ${QUEST_FIELDS} } weeklyQuests { ${QUEST_FIELDS} } monthlyQuests { ${QUEST_FIELDS} } profile { points weekStreak } } }`;
const CLAIM = `mutation ($id: ID!) {
  claimQuest(questId: $id) { dailyQuests { id progress completed } profile { points } }
}`;

beforeEach(async () => {
  await seedHandPickedVenues(db());
  // Check-ins need a show on: one at each venue, doors an hour ago, on for three more hours.
  for (const venueId of VENUES) await showAt(venueId, -1, -0.5, 3);
});

describe("checking in with a QR code", () => {
  it("earns the venue's points and records it", async () => {
    const ann = await newPlayer("ann");
    const { checkInWithCode: reward } = await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    expect(reward).toMatchObject({
      venueId: "v1",
      venueName: "The Horseshoe Tavern",
      method: "QR",
      points: 25,
      previousPoints: 0,
      checkInCount: 1,
      previousLevel: 1,
      level: 1,
      coinsEarned: 0,
    });
    expect(reward.me.profile).toEqual({ points: 25, coins: 0, level: 1, checkInCount: 1 });
    expect(reward.me.venuesCheckedInToday).toEqual(["v1"]);
    const ledger = await ledgerOf(ann);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ amount: 25, currency: "POINTS", reason: "CHECKIN" });
  });

  it("refuses made-up, old and unknown codes", async () => {
    const ann = await newPlayer("ann");
    expect((await refused(BY_CODE, { code: "bardfinder:venue:v1" }, ann)).message).toBe(
      "That's not a BardFinder check-in code",
    );
    const madeUp = checkInCode("v1", "0".repeat(32));
    expect((await refused(BY_CODE, { code: madeUp }, ann)).message).toMatch(/isn't valid anymore/);

    // A hidden venue's code stops working.
    const code = await codeFor("v2");
    await db().venue.update({ where: { id: "v2" }, data: { hidden: true } });
    expect((await refused(BY_CODE, { code }, ann)).message).toMatch(/isn't valid anymore/);
    expect(await ledgerOf(ann)).toHaveLength(0);
  });

  it("needs a signed-in player with a character", async () => {
    const code = await codeFor("v1");
    expect((await refused(BY_CODE, { code }, null)).code).toBe("UNAUTHENTICATED");
    const { uid } = await recordSignIn("new@example.com", "dev");
    expect((await refused(BY_CODE, { code }, uid)).message).toBe("Make your character first");
  });
});

describe("checking in by location", () => {
  it("earns 10 points within 100 m", async () => {
    const ann = await newPlayer("ann");
    const { checkInByLocation: reward } = await ok(
      BY_LOCATION,
      { venueId: "v1", location: { ...north(60), accuracy: 30 } },
      ann,
    );
    expect(reward).toMatchObject({ method: "GPS", points: 10, checkInCount: 1 });
    expect((await profileOf(ann)).points).toBe(10);
  });

  it("refuses being too far away or too unsure", async () => {
    const ann = await newPlayer("ann");
    const far = await refused(
      BY_LOCATION,
      { venueId: "v1", location: { ...north(150), accuracy: 10 } },
      ann,
    );
    expect(far.message).toBe(
      "You're about 150 m from The Horseshoe Tavern. Get within 100 m to check in.",
    );
    const rough = await refused(
      BY_LOCATION,
      { venueId: "v1", location: { ...HORSESHOE, accuracy: 250 } },
      ann,
    );
    expect(rough.message).toMatch(/^Your location is only accurate to about 250 m/);
    const nonsense = await refused(
      BY_LOCATION,
      { venueId: "v1", location: { latitude: 200, longitude: 0, accuracy: 5 } },
      ann,
    );
    expect(nonsense.code).toBe("BAD_USER_INPUT");
    const missing = await refused(
      BY_LOCATION,
      { venueId: "nope", location: { ...HORSESHOE, accuracy: 5 } },
      ann,
    );
    expect(missing.code).toBe("NOT_FOUND");
    expect(await ledgerOf(ann)).toHaveLength(0);
  });
});

describe("checking in only while a show is on", () => {
  beforeEach(async () => {
    await db().event.deleteMany({ where: { venueId: "v1" } });
  });

  it("refuses by location too when nothing is on", async () => {
    const ann = await newPlayer("ann");
    const near = await refused(
      BY_LOCATION,
      { venueId: "v1", location: { ...HORSESHOE, accuracy: 10 } },
      ann,
    );
    expect(near.message).toMatch(/^There's no show on at The Horseshoe Tavern/);
  });

  it("refuses when nothing is on, and says when doors open later today", async () => {
    const ann = await newPlayer("ann");
    const code = await codeFor("v1");
    expect((await refused(BY_CODE, { code }, ann)).message).toBe(
      "There's no show on at The Horseshoe Tavern right now. Check in while a show is on.",
    );
    // Over an hour ago, or not open yet.
    await showAt("v1", -6, -5, -1, "Earlier");
    expect((await refused(BY_CODE, { code }, ann)).message).toMatch(/^There's no show on/);
    const later = await showAt("v1", 0.5, 1, 4, "Later");
    const sameDay = torontoDay(later.doorsAt!) === torontoDay();
    expect((await refused(BY_CODE, { code }, ann)).message).toMatch(
      sameDay
        ? /^Check-ins at The Horseshoe Tavern open at .+ when doors open\.$/
        : /^There's no show on/,
    );
    expect(await ledgerOf(ann)).toHaveLength(0);
  });

  it("records which show it was, and counts four hours when there's no end time", async () => {
    const ann = await newPlayer("ann");
    const show = await showAt("v1", -3.5, -3, null, "No End");
    expect((await ok(`{ venue(id: "v1") { showOnNow { id } } }`, {}, ann)).venue.showOnNow).toEqual(
      {
        id: show.id,
      },
    );
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    const checkIn = await db().checkIn.findFirstOrThrow({ where: { userId: ann } });
    expect(checkIn.eventId).toBe(show.id);

    await db().event.update({
      where: { id: show.id },
      data: { startsAt: new Date(Date.now() - 4.5 * HOUR), doorsAt: null },
    });
    expect(
      (await ok(`{ venue(id: "v1") { showOnNow { id } } }`, {}, ann)).venue.showOnNow,
    ).toBeNull();
  });

  it("ignores shows that aren't on any more", async () => {
    const ann = await newPlayer("ann");
    const show = await showAt("v1", -1, -0.5, 3);
    await db().event.update({ where: { id: show.id }, data: { status: "CANCELLED" } });
    expect((await refused(BY_CODE, { code: await codeFor("v1") }, ann)).message).toMatch(
      /^There's no show on/,
    );
  });
});

describe("daily limits", () => {
  it("allows one check-in per venue per day, however it's done", async () => {
    const ann = await newPlayer("ann");
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    const again = await refused(
      BY_LOCATION,
      { venueId: "v1", location: { ...HORSESHOE, accuracy: 5 } },
      ann,
    );
    expect(again.message).toBe(
      "You already checked in at The Horseshoe Tavern today. Come back tomorrow!",
    );
    // Another player can.
    const bob = await newPlayer("bob");
    await ok(BY_CODE, { code: await codeFor("v1") }, bob);
  });

  it("allows 5 check-ins a day, even when 6 arrive at once", async () => {
    const ann = await newPlayer("ann");
    const codes = await Promise.all(VENUES.map(codeFor));
    const results = await Promise.all(codes.map((code) => run(BY_CODE, { code }, ann)));
    const failed = results.filter((r) => r.errors);
    expect(results.length - failed.length).toBe(5);
    expect(failed).toHaveLength(1);
    expect(failed[0]!.errors![0]!.message).toMatch(/You've checked in 5 times today/);
    expect(await db().checkIn.count({ where: { userId: ann } })).toBe(5);
    expect(await db().pointEntry.count({ where: { userId: ann, reason: "CHECKIN" } })).toBe(5);
  });

  it("refuses the same venue twice at once", async () => {
    const ann = await newPlayer("ann");
    const code = await codeFor("v1");
    const results = await Promise.all([run(BY_CODE, { code }, ann), run(BY_CODE, { code }, ann)]);
    expect(results.filter((r) => !r.errors)).toHaveLength(1);
    expect((await profileOf(ann)).points).toBe(25);
  });
});

describe("levels and coins", () => {
  it("gives exactly one coin for each new level", async () => {
    const ann = await newPlayer("ann");
    for (let daysAgo = 1; daysAgo <= 4; daysAgo++) await pastCheckIn(ann, "v1", daysAgo);

    // The fifth check-in reaches level 2.
    const { checkInWithCode: fifth } = await ok(BY_CODE, { code: await codeFor("v2") }, ann);
    expect(fifth).toMatchObject({ checkInCount: 5, previousLevel: 1, level: 2, coinsEarned: 1 });
    expect(fifth.me.profile).toMatchObject({ coins: 1, level: 2 });
    const coins = (await ledgerOf(ann)).filter((e) => e.currency === "COINS");
    expect(coins).toHaveLength(1);
    expect(coins[0]).toMatchObject({ amount: 1, reason: "LEVEL_UP" });
    // The level-up goes in the Inbox, but doesn't pop up: the check-in already shows it.
    const notices = await db().notification.findMany({ where: { userId: ann } });
    expect(notices).toEqual([
      expect.objectContaining({ kind: "LEVEL_UP", title: "You reached level 2!", readAt: null }),
    ]);
    expect(await ok(`{ latestNotice { id } inboxUnread }`, {}, ann)).toEqual({
      latestNotice: null,
      inboxUnread: 1,
    });

    // The sixth doesn't.
    const { checkInWithCode: sixth } = await ok(BY_CODE, { code: await codeFor("v3") }, ann);
    expect(sixth).toMatchObject({ checkInCount: 6, previousLevel: 2, level: 2, coinsEarned: 0 });
    expect((await profileOf(ann)).coins).toBe(1);
    expect(await db().notification.count({ where: { userId: ann } })).toBe(1);
  });
});

type QuestRow = {
  id: string;
  cadence: string;
  xp: number;
  goal: number;
  progress: number;
  completed: boolean;
};

describe("quests", () => {
  it("gives light daily quests and pays each once a day", async () => {
    const ann = await newPlayer("ann");
    const { me } = await ok(QUESTS_QUERY, {}, ann);
    expect(me.dailyQuests.map((q: QuestRow) => [q.id, q.progress])).toEqual([
      ["daily_open", 1], // opening the app is enough
      ["daily_outfit", 0],
      ["daily_rsvp", 0],
    ]);
    expect(me.weeklyQuests).toHaveLength(3);
    expect(me.monthlyQuests).toHaveLength(3);
    expect((await refused(CLAIM, { id: "daily_outfit" }, ann)).message).toMatch(/^Not done yet: /);

    // Change the look and say you're going to a show.
    await ok(`mutation { unequipItem(slot: HAT) { id } }`, {}, ann);
    await seedSampleEvents(db());
    const show = await db().event.findFirstOrThrow({
      where: { startsAt: { gte: new Date() }, status: "ACTIVE" },
      orderBy: { startsAt: "asc" },
    });
    await ok(
      `mutation ($id: ID!) { setRsvp(eventId: $id, going: true) { id } }`,
      { id: show.id },
      ann,
    );

    let points = 0;
    for (const quest of (await ok(QUESTS_QUERY, {}, ann)).me.dailyQuests as QuestRow[]) {
      expect(quest.progress).toBe(quest.goal);
      const { claimQuest } = await ok(CLAIM, { id: quest.id }, ann);
      points += quest.xp;
      expect(claimQuest.profile.points).toBe(points);
    }
    expect((await refused(CLAIM, { id: "daily_open" }, ann)).message).toBe(
      "You already completed this quest today",
    );
    expect(await db().pointEntry.count({ where: { userId: ann, reason: "QUEST" } })).toBe(3);
  });

  it("pays weekly quests once a week, for going out", async () => {
    const ann = await newPlayer("ann");
    // Everything a weekly quest can ask, today: two check-ins at new venues, three shows,
    // a busker and a new favourite genre (only "two nights out" needs another day).
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    await ok(BY_CODE, { code: await codeFor("v2") }, ann);
    await seedSampleEvents(db());
    const shows = await db().event.findMany({
      where: { startsAt: { gte: new Date() }, status: "ACTIVE" },
      take: 3,
    });
    for (const show of shows) await db().rsvp.create({ data: { userId: ann, eventId: show.id } });
    await spotABusker(ann);
    await ok(`mutation { updateProfile(favoriteGenres: ["jazz"]) { id } }`, {}, ann);

    const weekly = (await ok(QUESTS_QUERY, {}, ann)).me.weeklyQuests as QuestRow[];
    expect(weekly.every((q) => q.cadence === "WEEKLY")).toBe(true);
    const ready = weekly.find((q) => q.progress === q.goal)!;
    await ok(CLAIM, { id: ready.id }, ann);
    const saved = await db().questCompletion.findFirstOrThrow({ where: { userId: ann } });
    expect(saved.day).toEqual(dayAsDate(periodStart("WEEKLY", torontoDay())));
    expect((await refused(CLAIM, { id: ready.id }, ann)).message).toBe(
      "You already completed this quest this week",
    );

    // A quest that isn't in this week's pick can't be claimed.
    const notPicked = [
      "week_two_shows",
      "week_two_nights",
      "week_new_venue",
      "week_rsvp_three",
      "week_busker",
      "week_genre",
    ].find((id) => !weekly.some((q) => q.id === id))!;
    expect((await refused(CLAIM, { id: notPicked }, ann)).message).toBe(
      "That isn't one of your quests right now",
    );
  });

  it("pays a quest once when claimed twice at once", async () => {
    const ann = await newPlayer("ann");
    const results = await Promise.all([1, 2, 3].map(() => run(CLAIM, { id: "daily_open" }, ann)));
    expect(results.filter((r) => !r.errors)).toHaveLength(1);
    expect(await db().pointEntry.count({ where: { userId: ann, reason: "QUEST" } })).toBe(1);
  });

  it("counts only venues never visited before as new", async () => {
    const ann = await newPlayer("ann");
    await pastCheckIn(ann, "v1", 40);
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    expect((await questFacts(ann, "DAILY", torontoDay())).newVenues).toBe(0);
    await ok(BY_CODE, { code: await codeFor("v2") }, ann);
    expect((await questFacts(ann, "DAILY", torontoDay())).newVenues).toBe(1);
    expect((await questFacts(ann, "MONTHLY", torontoDay())).checkIns).toBe(2);
  });

  it("counts a look change for the outfit quest", async () => {
    const ann = await newPlayer("ann");
    expect((await questFacts(ann, "DAILY", torontoDay())).lookChanged).toBe(false);
    await ok(`mutation { unequipItem(slot: SHOES) { id } }`, {}, ann);
    expect((await questFacts(ann, "DAILY", torontoDay())).lookChanged).toBe(true);
  });
});

describe("week streaks", () => {
  it("counts weeks in a row with a check-in", async () => {
    const ann = await newPlayer("ann");
    expect((await ok(QUESTS_QUERY, {}, ann)).me.profile.weekStreak).toBe(0);
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    await pastCheckIn(ann, "v2", 7);
    await pastCheckIn(ann, "v2", 14);
    expect((await ok(QUESTS_QUERY, {}, ann)).me.profile.weekStreak).toBe(3);
  });
});
