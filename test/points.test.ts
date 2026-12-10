import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { checkInCode } from "../src/lib/check-in-code";
import { QUESTS } from "../src/lib/quests";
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
const pastCheckIn = (userId: string, venueId: string, daysAgo: number) =>
  db().checkIn.create({
    data: {
      userId,
      venueId,
      method: "QR",
      points: 10,
      day: dayAsDate(addDays(torontoDay(), -daysAgo)),
    },
  });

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

const REWARD = `venueId venueName method points previousPoints checkInCount previousLevel level
  coinsEarned me { profile { points coins level checkInCount } venuesCheckedInToday }`;
const BY_CODE = `mutation ($code: String!) { checkInWithCode(code: $code) { ${REWARD} } }`;
const BY_LOCATION = `mutation ($venueId: ID!, $location: LocationInput!) {
  checkInByLocation(venueId: $venueId, location: $location) { ${REWARD} }
}`;
const QUESTS_QUERY = `{ me { dailyQuests { id title xp goal progress completed } profile { points weekStreak } } }`;
const CLAIM = `mutation ($id: ID!) {
  claimQuest(questId: $id) { dailyQuests { id progress completed } profile { points } }
}`;

beforeEach(async () => {
  await seedHandPickedVenues(db());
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
    const codes = await Promise.all(["v1", "v2", "v3", "v4", "v5", "v6"].map(codeFor));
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

    // The sixth doesn't.
    const { checkInWithCode: sixth } = await ok(BY_CODE, { code: await codeFor("v3") }, ann);
    expect(sixth).toMatchObject({ checkInCount: 6, previousLevel: 2, level: 2, coinsEarned: 0 });
    expect((await profileOf(ann)).coins).toBe(1);
  });
});

describe("daily quests", () => {
  it("picks three, and pays each once it's done", async () => {
    const ann = await newPlayer("ann");
    const { me } = await ok(QUESTS_QUERY, {}, ann);
    expect(me.dailyQuests).toHaveLength(3);
    expect(
      me.dailyQuests.every(
        (q: { progress: number; completed: boolean }) => q.progress === 0 && !q.completed,
      ),
    ).toBe(true);

    // Not done yet.
    const first = me.dailyQuests[0];
    const early = await refused(CLAIM, { id: first.id }, ann);
    expect(early.message).toMatch(/^Not done yet: /);

    // Not one of today's.
    const other = QUESTS.find((q) => !me.dailyQuests.some((d: { id: string }) => d.id === q.id))!;
    expect((await refused(CLAIM, { id: other.id }, ann)).message).toBe(
      "That isn't one of today's quests",
    );

    // Do everything any quest asks: check in at a new venue today after two days in a row,
    // say you're going to two shows, add a favourite genre, and spot a busker.
    await pastCheckIn(ann, "v2", 1);
    await pastCheckIn(ann, "v2", 2);
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    await seedSampleEvents(db());
    const shows = await db().event.findMany({
      where: { startsAt: { gte: new Date() } },
      take: 2,
      orderBy: { startsAt: "asc" },
    });
    for (const show of shows) {
      await ok(
        `mutation ($id: ID!) { setRsvp(eventId: $id, going: true) { id } }`,
        { id: show.id },
        ann,
      );
    }
    await ok(`mutation { updateProfile(favoriteGenres: ["jazz"]) { id } }`, {}, ann);
    await spotABusker(ann);

    const ready = (await ok(QUESTS_QUERY, {}, ann)).me.dailyQuests;
    expect(ready.every((q: { progress: number; goal: number }) => q.progress === q.goal)).toBe(
      true,
    );

    let points = 25; // the check-in
    for (const quest of ready) {
      const { claimQuest } = await ok(CLAIM, { id: quest.id }, ann);
      points += quest.xp;
      expect(claimQuest.profile.points).toBe(points);
      expect(claimQuest.dailyQuests.find((q: { id: string }) => q.id === quest.id).completed).toBe(
        true,
      );
    }
    expect((await refused(CLAIM, { id: first.id }, ann)).message).toBe(
      "You already completed this quest today",
    );
    expect(await db().pointEntry.count({ where: { userId: ann, reason: "QUEST" } })).toBe(3);
  });

  it("pays a quest once when claimed twice at once", async () => {
    const ann = await newPlayer("ann");
    const quests = (await ok(QUESTS_QUERY, {}, ann)).me.dailyQuests;
    // Make every quest done (as above, in short).
    await pastCheckIn(ann, "v2", 1);
    await pastCheckIn(ann, "v2", 2);
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    await seedSampleEvents(db());
    const shows = await db().event.findMany({ where: { startsAt: { gte: new Date() } }, take: 2 });
    for (const show of shows) await db().rsvp.create({ data: { userId: ann, eventId: show.id } });
    await db().profile.update({ where: { userId: ann }, data: { genresGrewAt: new Date() } });
    await spotABusker(ann);

    const results = await Promise.all([1, 2, 3].map(() => run(CLAIM, { id: quests[0].id }, ann)));
    expect(results.filter((r) => !r.errors)).toHaveLength(1);
    expect(await db().pointEntry.count({ where: { userId: ann, reason: "QUEST" } })).toBe(1);
  });

  it("counts only venues never visited before as new", async () => {
    const ann = await newPlayer("ann");
    await pastCheckIn(ann, "v1", 3);
    await ok(BY_CODE, { code: await codeFor("v1") }, ann);
    expect((await questFacts(ann, torontoDay())).newVenuesToday).toBe(0);
    await ok(BY_CODE, { code: await codeFor("v2") }, ann);
    expect((await questFacts(ann, torontoDay())).newVenuesToday).toBe(1);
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
