import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { torontoDay } from "../src/lib/toronto-time";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { questFacts } from "../src/server/points/records";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Friends (requests by friend code, what friends may see) and busker pins (going live, spotting,
// merging spots, limits, ending), run through the real schema against a throwaway Postgres.

async function run(source: string, variableValues: Record<string, unknown>, userId: string | null) {
  return (await graphql({
    schema,
    source,
    variableValues,
    contextValue: createContext(userId),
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

/** A player with a character, and their friend code. */
async function newPlayer(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name.toLowerCase()}@example.com`, "dev", options)).uid;
  const profile = await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return { id: uid, code: profile.friendCode };
}

const SEND = `mutation ($code: String!) { sendFriendRequest(code: $code) { id playerName relation } }`;
const RESPOND = `mutation ($id: ID!, $accept: Boolean!) { respondToFriendRequest(id: $id, accept: $accept) }`;
const REQUESTS = `{
  friendRequests { id from { id playerName relation achievements goingTo { id } } }
  sentFriendRequests { id to { playerName } }
}`;
const FRIENDS = `{ friends { id playerName level relation achievements goingTo { title } } }`;
const PLAYER = `query ($id: ID!) { player(id: $id) { playerName achievements goingTo { title } } }`;
const LOOKUP = `query ($code: String!) { playerByFriendCode(code: $code) { id playerName relation achievements } }`;

const here = { latitude: 43.6544, longitude: -79.3807, accuracy: 15 }; // Yonge-Dundas Square
/** About `metres` north of `here`. */
const north = (metres: number) => ({ ...here, latitude: here.latitude + metres / 111_000 });

const GO_LIVE = `mutation ($input: PerformingPinInput!) {
  goLive(input: $input) { id kind name genre tipUrl expiresAt sightings mine }
}`;
const SPOT = `mutation ($input: SpottedPinInput!) {
  spotBusker(input: $input) { addedToExisting pin { id kind name sightings expiresAt spottedByMe mine } }
}`;
const PINS = `{ buskerPins { id kind name sightings mine } }`;
const END = `mutation ($id: ID!) { endBuskerPin(id: $id) }`;

const live = (changes: Record<string, unknown> = {}) => ({
  ...here,
  name: "Maria Santos",
  genre: "jazz",
  tipLink: "ko-fi.com/maria",
  hours: 2,
  ...changes,
});

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("friends", () => {
  it("adds a friend by code once they accept, and shows only what friends may see", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");

    // Ann finds Bob by his code (typed loosely) and sees his name and level, nothing more.
    const found = await ok(
      LOOKUP,
      { code: ` ${bob.code.slice(0, 3).toLowerCase()}-${bob.code.slice(3)}` },
      ann.id,
    );
    expect(found.playerByFriendCode).toEqual({
      id: bob.id,
      playerName: "Bob",
      relation: "NONE",
      achievements: null,
    });
    expect((await ok(LOOKUP, { code: "ZZZZZZ" }, ann.id)).playerByFriendCode).toBeNull();
    expect((await refused(LOOKUP, { code: ann.code }, ann.id)).message).toBe(
      "That's your own code",
    );
    expect((await refused(LOOKUP, { code: "12" }, ann.id)).message).toBe(
      "Friend codes are 6 letters and numbers",
    );

    expect((await ok(SEND, { code: bob.code }, ann.id)).sendFriendRequest).toMatchObject({
      playerName: "Bob",
      relation: "REQUEST_SENT",
    });
    expect((await refused(SEND, { code: bob.code }, ann.id)).message).toBe(
      "You already sent them a request",
    );

    // Bob sees the request; Ann's achievements and shows stay hidden until he accepts.
    const bobs = await ok(REQUESTS, {}, bob.id);
    expect(bobs.friendRequests).toEqual([
      {
        id: expect.any(String),
        from: {
          id: ann.id,
          playerName: "Ann",
          relation: "REQUEST_RECEIVED",
          achievements: null,
          goingTo: null,
        },
      },
    ]);
    expect((await ok(REQUESTS, {}, ann.id)).sentFriendRequests).toEqual([
      { id: bobs.friendRequests[0].id, to: { playerName: "Bob" } },
    ]);
    expect((await refused(PLAYER, { id: ann.id }, bob.id)).code).toBe("NOT_FOUND");
    // An admin can open anyone's profile, friends or not (from the admin look-up).
    const admin = await newPlayer("Ada", { admin: true });
    expect((await ok(PLAYER, { id: ann.id }, admin.id)).player).toEqual({
      playerName: "Ann",
      achievements: [],
      goingTo: [],
    });
    // Only Bob can answer it.
    expect(
      (await refused(RESPOND, { id: bobs.friendRequests[0].id, accept: true }, ann.id)).code,
    ).toBe("NOT_FOUND");

    // Ann is going to a show and has a check-in.
    const event = await db().event.create({
      data: {
        source: "USER",
        title: "Jazz Night",
        artistName: "The Quartet",
        venueId: "v1",
        startsAt: new Date(Date.now() + 2 * 86_400_000),
        rsvps: { create: { userId: ann.id } },
      },
    });
    await db().checkIn.create({
      data: {
        userId: ann.id,
        venueId: "v1",
        method: "GPS",
        day: new Date(`${torontoDay()}T00:00:00Z`),
        points: 10,
      },
    });

    expect(await ok(RESPOND, { id: bobs.friendRequests[0].id, accept: true }, bob.id)).toEqual({
      respondToFriendRequest: true,
    });
    const friends = (await ok(FRIENDS, {}, bob.id)).friends;
    expect(friends).toEqual([
      {
        id: ann.id,
        playerName: "Ann",
        level: 1,
        relation: "FRIENDS",
        achievements: ["first_show"],
        goingTo: [{ title: "Jazz Night" }],
      },
    ]);
    expect((await ok(PLAYER, { id: ann.id }, bob.id)).player.goingTo).toEqual([
      { title: "Jazz Night" },
    ]);
    // Friends see each other's Stat Sheet; other players don't.
    const STATS = `query ($id: ID!) { player(id: $id) { stats { gigs venues } } }`;
    expect((await ok(STATS, { id: ann.id }, bob.id)).player.stats).toEqual({ gigs: 1, venues: 1 });
    const cal = await newPlayer("Cal");
    expect((await refused(STATS, { id: ann.id }, cal.id)).code).toBe("NOT_FOUND");
    const going = await ok(
      `query ($id: ID!) { event(id: $id) { friendsGoing { playerName } } }`,
      { id: event.id },
      bob.id,
    );
    expect(going.event.friendsGoing).toEqual([{ playerName: "Ann" }]);
    // Lists of shows (Discover, the Calendar) carry friends going and the count too.
    const listed = await ok(
      `{ upcomingEvents { id goingCount friendsGoing { playerName } } }`,
      {},
      bob.id,
    );
    expect(listed.upcomingEvents.find((e: { id: string }) => e.id === event.id)).toEqual({
      id: event.id,
      goingCount: 1,
      friendsGoing: [{ playerName: "Ann" }],
    });
    // Ann isn't her own friend.
    const own = await ok(`{ upcomingEvents { id friendsGoing { playerName } } }`, {}, ann.id);
    expect(own.upcomingEvents.find((e: { id: string }) => e.id === event.id).friendsGoing).toEqual(
      [],
    );
    expect((await refused(SEND, { code: ann.code }, bob.id)).message).toBe(
      "You're already friends",
    );

    // Friends never see check-ins, location, balances or email: the Player type has none. (Stats
    // are only totals: gigs, venues, genres and gigs per month, never where or when.)
    const fields = await ok(`{ __type(name: "Player") { fields { name } } }`, {}, bob.id);
    expect(fields.__type.fields.map((f: { name: string }) => f.name).sort()).toEqual([
      "achievements",
      "character",
      "equipped",
      "favoriteGenres",
      "goingTo",
      "id",
      "level",
      "playerName",
      "relation",
      "stats",
    ]);

    // Removing ends it both ways.
    expect(
      await ok(`mutation ($id: ID!) { removeFriend(playerId: $id) }`, { id: bob.id }, ann.id),
    ).toEqual({
      removeFriend: true,
    });
    expect((await ok(FRIENDS, {}, bob.id)).friends).toEqual([]);
    expect((await refused(PLAYER, { id: ann.id }, bob.id)).code).toBe("NOT_FOUND");
  });

  it("makes friends at once when both asked, and lets requests be declined or cancelled", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const cat = await newPlayer("Cat");
    await ok(SEND, { code: bob.code }, ann.id);
    expect((await ok(SEND, { code: ann.code }, bob.id)).sendFriendRequest.relation).toBe("FRIENDS");
    expect(
      (await ok(FRIENDS, {}, ann.id)).friends.map((f: { playerName: string }) => f.playerName),
    ).toEqual(["Bob"]);

    // Cat declines Ann; Ann can ask again later. Ann cancels a request to Cat.
    await ok(SEND, { code: cat.code }, ann.id);
    const [request] = (await ok(REQUESTS, {}, cat.id)).friendRequests;
    await ok(RESPOND, { id: request.id, accept: false }, cat.id);
    expect((await ok(REQUESTS, {}, ann.id)).sentFriendRequests).toEqual([]);
    await ok(SEND, { code: cat.code }, ann.id);
    const [again] = (await ok(REQUESTS, {}, ann.id)).sentFriendRequests;
    expect(
      (
        await refused(
          `mutation ($id: ID!) { cancelFriendRequest(id: $id) }`,
          { id: again.id },
          cat.id,
        )
      ).code,
    ).toBe("NOT_FOUND");
    await ok(`mutation ($id: ID!) { cancelFriendRequest(id: $id) }`, { id: again.id }, ann.id);
    expect((await ok(REQUESTS, {}, cat.id)).friendRequests).toEqual([]);
  });

  it("needs a confirmed email, a real code and stays under the daily limit", async () => {
    const ann = await newPlayer("Ann");
    expect((await refused(SEND, { code: "ZZZZZZ" }, ann.id)).message).toBe(
      "No player has that code",
    );
    expect((await refused(SEND, { code: ann.code }, ann.id)).message).toBe("That's your own code");

    const others = await Promise.all(Array.from({ length: 21 }, (_, i) => newPlayer(`P${i}`)));
    for (const other of others.slice(0, 20)) await ok(SEND, { code: other.code }, ann.id);
    expect((await refused(SEND, { code: others[20]!.code }, ann.id)).message).toBe(
      "You can send friend requests 20 times a day. Try again tomorrow.",
    );

    await db().user.update({ where: { id: ann.id }, data: { emailVerifiedAt: null } });
    expect((await refused(SEND, { code: others[0]!.code }, ann.id)).message).toBe(
      "Confirm your email to add friends",
    );
  });

  it("limits friend-code lookups", async () => {
    const ann = await newPlayer("Ann");
    for (let i = 0; i < 30; i++) await ok(LOOKUP, { code: "ZZZZZZ" }, ann.id);
    expect((await refused(LOOKUP, { code: "ZZZZZZ" }, ann.id)).message).toBe(
      "That's a lot of codes. Try again in an hour.",
    );
  });
});

describe("buskers", () => {
  it("puts a busker on the map for the hours they pick, one live set at a time", async () => {
    const maria = await newPlayer("Maria");
    const bob = await newPlayer("Bob");
    const before = Date.now();
    const { goLive: pin } = await ok(GO_LIVE, { input: live() }, maria.id);
    expect(pin).toMatchObject({
      kind: "PERFORMING",
      name: "Maria Santos",
      tipUrl: "https://ko-fi.com/maria",
      sightings: 0,
      mine: true,
    });
    const hours = (new Date(pin.expiresAt).getTime() - before) / 3_600_000;
    expect(hours).toBeGreaterThan(1.99);
    expect(hours).toBeLessThan(2.01);

    // Others see it, but not as theirs; nobody sees who posted it.
    expect((await ok(PINS, {}, bob.id)).buskerPins).toEqual([
      { id: pin.id, kind: "PERFORMING", name: "Maria Santos", sightings: 0, mine: false },
    ]);

    // Going live again moves the set rather than adding a second pin.
    const { goLive: moved } = await ok(
      GO_LIVE,
      { input: live({ ...north(400), hours: 1 }) },
      maria.id,
    );
    expect((await ok(PINS, {}, bob.id)).buskerPins.map((p: { id: string }) => p.id)).toEqual([
      moved.id,
    ]);

    // Only she (or an admin) can end it.
    expect((await refused(END, { id: moved.id }, bob.id)).code).toBe("NOT_FOUND");
    await ok(END, { id: moved.id }, maria.id);
    expect((await ok(PINS, {}, bob.id)).buskerPins).toEqual([]);
  });

  it("refuses bad tip links, places outside Toronto, inside venues, and too many sets", async () => {
    const maria = await newPlayer("Maria");
    expect(
      (await refused(GO_LIVE, { input: live({ tipLink: "https://example.com/pay" }) }, maria.id))
        .message,
    ).toMatch(/^Use a PayPal\.me, Ko-fi/);
    expect((await refused(GO_LIVE, { input: live({ latitude: 45.42 }) }, maria.id)).message).toBe(
      "BardFinder only covers Toronto for now",
    );
    const venue = await db().venue.findUniqueOrThrow({ where: { id: "v1" } });
    const inside = live({ latitude: venue.latitude, longitude: venue.longitude });
    expect((await refused(GO_LIVE, { input: inside }, maria.id)).message).toBe(
      `You're at ${venue.name}. Check in there instead of busking.`,
    );
    for (let i = 0; i < 5; i++) await ok(GO_LIVE, { input: live() }, maria.id);
    expect((await refused(GO_LIVE, { input: live() }, maria.id)).message).toBe(
      "You can go live 5 times a day. Try again tomorrow.",
    );
  });

  it('says what a busker is "Playing near", when a place is close', async () => {
    const maria = await newPlayer("Maria");
    const venue = await db().venue.findUniqueOrThrow({ where: { id: "v1" } });
    const NEAR = `{ buskerPins { nearPlace } }`;
    const beside = { latitude: venue.latitude + 150 / 111_000, longitude: venue.longitude };
    await ok(GO_LIVE, { input: live(beside) }, maria.id);
    expect((await ok(NEAR, {}, maria.id)).buskerPins).toEqual([{ nearPlace: venue.name }]);
    const far = { latitude: venue.latitude + 5000 / 111_000, longitude: venue.longitude };
    await ok(GO_LIVE, { input: live(far) }, maria.id);
    expect((await ok(NEAR, {}, maria.id)).buskerPins).toEqual([{ nearPlace: null }]);
  });

  it("merges spots of the same busker into one pin, and counts them for the quest", async () => {
    const maria = await newPlayer("Maria");
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");

    // Ann spots someone: a new pin for an hour, spotted by her.
    const first = (await ok(SPOT, { input: { ...here, genre: "folk" } }, ann.id)).spotBusker;
    expect(first).toMatchObject({
      addedToExisting: false,
      pin: { kind: "SPOTTED", name: null, sightings: 1, spottedByMe: true, mine: true },
    });
    // Bob, 30 m away, adds to it; Ann can't count it twice.
    const second = (await ok(SPOT, { input: { ...north(30), genre: "folk" } }, bob.id)).spotBusker;
    expect(second).toMatchObject({
      addedToExisting: true,
      pin: { id: first.pin.id, sightings: 2 },
    });
    expect((await refused(SPOT, { input: { ...here, genre: "folk" } }, ann.id)).message).toBe(
      "You already spotted this busker",
    );
    // 200 m away is someone else.
    expect(
      (await ok(SPOT, { input: { ...north(200), genre: "rock" } }, bob.id)).spotBusker
        .addedToExisting,
    ).toBe(false);

    // Spotting a busker who went live adds to their pin; they can't spot themselves.
    const { goLive: set } = await ok(GO_LIVE, { input: live(north(1000)) }, maria.id);
    expect(
      (await ok(SPOT, { input: { ...north(1010), genre: "jazz" } }, ann.id)).spotBusker.pin,
    ).toMatchObject({
      id: set.id,
      sightings: 1,
      expiresAt: set.expiresAt,
    });
    expect(
      (await refused(SPOT, { input: { ...north(1000), genre: "jazz" } }, maria.id)).message,
    ).toBe("That's you! You're already live here.");

    // The Spot a Busker quest counts today's spots.
    const facts = await questFacts(ann.id, "DAILY", torontoDay());
    expect(facts.buskersSpotted).toBe(2);
  });

  it("limits spots, drops expired pins and lets admins remove any pin", async () => {
    const ann = await newPlayer("Ann");
    const admin = await newPlayer("Boss", { admin: true });
    for (let i = 0; i < 10; i++) {
      await ok(SPOT, { input: { ...north(i * 200), genre: "folk" } }, ann.id);
    }
    expect(
      (await refused(SPOT, { input: { ...north(5000), genre: "folk" } }, ann.id)).message,
    ).toBe("You can spot buskers 10 times a day. Try again tomorrow.");
    const pins = (await ok(PINS, {}, admin.id)).buskerPins;
    expect(pins).toHaveLength(10);

    // An admin takes one down; an expired one drops off by itself.
    await ok(END, { id: pins[0].id }, admin.id);
    await db().buskerPin.update({
      where: { id: pins[1].id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await ok(PINS, {}, admin.id)).buskerPins).toHaveLength(8);
    expect(
      (await db().buskerPin.findUniqueOrThrow({ where: { id: pins[0].id } })).removedById,
    ).toBe(admin.id);
    expect((await refused(END, { id: pins[0].id }, admin.id)).code).toBe("NOT_FOUND");

    // Pins are deleted 30 days after they expire, next time someone places one.
    await db().buskerPin.update({
      where: { id: pins[2].id },
      data: { expiresAt: new Date(Date.now() - 31 * 86_400_000) },
    });
    const bob = await newPlayer("Bob");
    await ok(SPOT, { input: { ...north(9000), genre: "folk" } }, bob.id);
    expect(await db().buskerPin.findUnique({ where: { id: pins[2].id } })).toBeNull();
    expect(await db().buskerPin.findUnique({ where: { id: pins[1].id } })).not.toBeNull();
  });

  it("needs GPS accurate enough to place the pin", async () => {
    const ann = await newPlayer("Ann");
    expect(
      (await refused(SPOT, { input: { ...here, accuracy: 400, genre: "folk" } }, ann.id)).message,
    ).toBe("Your location isn't accurate enough yet. Wait a moment and try again.");
  });
});
