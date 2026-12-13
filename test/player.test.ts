import { graphql, type ExecutionResult } from "graphql";
import { describe, expect, it } from "vitest";
import { deleteAccount, recordSignIn, signUp } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// The character, profile and store mutations, run through the real schema against a throwaway
// Postgres. Ann and Bob are dev sign-in accounts.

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

/** Runs and expects success. */
async function ok(source: string, variables: Record<string, unknown>, userId: string | null) {
  const result = await run(source, variables, userId);
  expect(result.errors).toBeUndefined();
  return result.data!;
}

/** Runs and expects one error; returns its message and code. */
async function refused(source: string, variables: Record<string, unknown>, userId: string | null) {
  const result = await run(source, variables, userId);
  expect(result.errors).toHaveLength(1);
  return { message: result.errors![0]!.message, code: result.errors![0]!.extensions.code };
}

const newUser = async (name: string) => (await recordSignIn(`${name}@example.com`, "dev")).uid;
const profileOf = (userId: string) => db().profile.findUniqueOrThrow({ where: { userId } });
const setPoints = (userId: string, points: number, coins = 0) =>
  db().profile.update({ where: { userId }, data: { points, coins } });

const LOOK = {
  skin: "#EDB98A",
  hair: "curly",
  hairColor: "#22d3ee",
  outfit: "#533483",
};
const GENRES = ["jazz", "math_rock"];

const CREATE = `mutation ($name: String!, $character: CharacterInput!, $genres: [String!]! = ["jazz", "math_rock"]) {
  createCharacter(playerName: $name, character: $character, favoriteGenres: $genres) {
    id playerName characterCreated favoriteGenres character { skin hair hairColor outfit }
  }
}`;
const UPDATE_CHARACTER = `mutation ($character: CharacterInput!) {
  updateCharacter(character: $character) { character { hair outfit } }
}`;
const UPDATE_PROFILE = `mutation ($name: String, $genres: [String!]) {
  updateProfile(playerName: $name, favoriteGenres: $genres) { playerName favoriteGenres }
}`;
const BUY = `mutation ($id: ID!) {
  buyItem(itemId: $id) { ownedItemIds profile { points coins equipped { hat shirt } } }
}`;
const EQUIP = `mutation ($id: ID!) { equipItem(itemId: $id) { equipped { hat shirt shoes } } }`;
const UNEQUIP = `mutation ($slot: ItemSlot!) { unequipItem(slot: $slot) { equipped { hat shirt } } }`;

async function playerWithCharacter(name: string) {
  const id = await newUser(name);
  await ok(CREATE, { name, character: LOOK }, id);
  return id;
}

describe("making a character", () => {
  it("names the player and saves the look and genres, once", async () => {
    const ann = await newUser("ann");
    expect(await profileOf(ann)).toMatchObject({ characterCreated: false, character: null });

    const data = await ok(CREATE, { name: "  Night Crawler ", character: LOOK }, ann);
    expect(data.createCharacter).toMatchObject({
      id: ann,
      playerName: "Night Crawler",
      characterCreated: true,
      favoriteGenres: GENRES,
      character: LOOK,
    });

    const again = await refused(CREATE, { name: "Someone Else", character: LOOK }, ann);
    expect(again.code).toBe("BAD_USER_INPUT");
    expect((await profileOf(ann)).playerName).toBe("Night Crawler");
  });

  it("needs at least one genre from the list", async () => {
    const ann = await newUser("ann");
    for (const genres of [[], ["spicy jazz"], ["other"]]) {
      expect((await refused(CREATE, { name: "Ann", character: LOOK, genres }, ann)).code).toBe(
        "BAD_USER_INPUT",
      );
    }
    const data = await ok(CREATE, { name: "Ann", character: LOOK, genres: ["punk", "punk"] }, ann);
    expect(data.createCharacter.favoriteGenres).toEqual(["punk"]);
  });

  it("takes any name: there's no word filter", async () => {
    const ann = await newUser("ann");
    await ok(CREATE, { name: "Big Shit Energy", character: LOOK }, ann);
  });

  it("refuses looks the character screen doesn't offer, and empty or long names", async () => {
    const ann = await newUser("ann");
    for (const character of [
      { ...LOOK, skin: "#00ff00" },
      { ...LOOK, hair: "dreadlocks-of-doom" },
      { ...LOOK, outfit: "red" },
    ]) {
      expect((await refused(CREATE, { name: "Ann", character }, ann)).code).toBe("BAD_USER_INPUT");
    }
    await refused(CREATE, { name: "   ", character: LOOK }, ann);
    await refused(CREATE, { name: "x".repeat(25), character: LOOK }, ann);
    await refused(CREATE, { name: "two\nlines", character: LOOK }, ann);
    expect((await profileOf(ann)).characterCreated).toBe(false);
  });

  it("needs a signed-in user", async () => {
    expect((await refused(CREATE, { name: "Ann", character: LOOK }, null)).code).toBe(
      "UNAUTHENTICATED",
    );
  });

  it("changes the look only after the character is made", async () => {
    const ann = await newUser("ann");
    expect((await refused(UPDATE_CHARACTER, { character: LOOK }, ann)).message).toBe(
      "Make your character first.",
    );
    await ok(CREATE, { name: "Ann", character: LOOK }, ann);
    const data = await ok(
      UPDATE_CHARACTER,
      { character: { ...LOOK, hair: "bald", outfit: "#e94560" } },
      ann,
    );
    expect(data.updateCharacter.character).toEqual({ hair: "bald", outfit: "#e94560" });
  });
});

describe("the profile", () => {
  it("changes the name and favourite genres, and notes when genres were added", async () => {
    const ann = await playerWithCharacter("ann");
    const data = await ok(
      UPDATE_PROFILE,
      { name: "Queen West", genres: ["jazz", "r&b", "jazz"] },
      ann,
    );
    expect(data.updateProfile).toEqual({
      playerName: "Queen West",
      favoriteGenres: ["jazz", "r&b"],
    });
    const grewAt = (await profileOf(ann)).genresGrewAt;
    expect(grewAt).not.toBeNull();

    // Removing one isn't adding one.
    await ok(UPDATE_PROFILE, { genres: ["jazz"] }, ann);
    expect((await profileOf(ann)).genresGrewAt).toEqual(grewAt);
    expect((await profileOf(ann)).playerName).toBe("Queen West");
  });

  it("refuses genres that aren't on the list", async () => {
    const ann = await playerWithCharacter("ann");
    await refused(UPDATE_PROFILE, { genres: ["jazz", "polka-ish"] }, ann);
    await refused(UPDATE_PROFILE, { name: "   " }, ann);
    expect(await profileOf(ann)).toMatchObject({ playerName: "ann", favoriteGenres: GENRES });
  });

  it("counts check-ins, and shows owned items only to their owner", async () => {
    const ann = await playerWithCharacter("ann");
    await db().venue.create({
      data: {
        id: "v-test",
        name: "Test Hall",
        latitude: 43.65,
        longitude: -79.38,
        venueType: "bar",
        source: "SEED",
      },
    });
    await db().checkIn.create({
      data: {
        userId: ann,
        venueId: "v-test",
        method: "GPS",
        day: new Date("2026-12-09"),
        points: 10,
      },
    });
    const data = await ok(`{ me { ownedItemIds profile { checkInCount level } } }`, {}, ann);
    expect(data.me).toEqual({ ownedItemIds: [], profile: { checkInCount: 1, level: 1 } });
    expect((await ok(`{ me { id } }`, {}, null)).me).toBeNull();
  });
});

describe("the store", () => {
  it("gives free items, puts them on and charges nothing", async () => {
    const ann = await playerWithCharacter("ann");
    const data = await ok(BUY, { id: "hat_beanie" }, ann);
    expect(data.buyItem).toEqual({
      ownedItemIds: ["hat_beanie"],
      profile: { points: 0, coins: 0, equipped: { hat: "hat_beanie", shirt: null } },
    });
    expect(await db().pointEntry.count()).toBe(0);
  });

  it("charges points or coins, with a ledger entry", async () => {
    const ann = await playerWithCharacter("ann");
    await setPoints(ann, 100, 5);
    const data = await ok(BUY, { id: "hat_cap" }, ann);
    expect(data.buyItem.profile).toMatchObject({
      points: 20,
      coins: 5,
      equipped: { hat: "hat_cap" },
    });
    await ok(BUY, { id: "shirt_neon" }, ann);
    expect(await profileOf(ann)).toMatchObject({ points: 20, coins: 2 });
    const entries = await db().pointEntry.findMany({ orderBy: { createdAt: "asc" } });
    expect(entries.map((e) => [e.amount, e.currency, e.reason, e.refId])).toEqual([
      [-80, "POINTS", "PURCHASE", "hat_cap"],
      [-3, "COINS", "PURCHASE", "shirt_neon"],
    ]);
  });

  it("refuses an item they can't afford, already have or that doesn't exist", async () => {
    const ann = await playerWithCharacter("ann");
    await setPoints(ann, 79, 1);
    expect((await refused(BUY, { id: "hat_cap" }, ann)).message).toBe("Need 80 pts!");
    expect((await refused(BUY, { id: "hat_halo" }, ann)).message).toBe("Need 2 coins!");
    expect((await refused(BUY, { id: "hat_rocket" }, ann)).code).toBe("NOT_FOUND");
    await ok(BUY, { id: "shirt_black" }, ann);
    expect((await refused(BUY, { id: "shirt_black" }, ann)).message).toBe(
      "You already have the Black Tee.",
    );
    expect(await profileOf(ann)).toMatchObject({ points: 79, coins: 1 });
    expect(await db().ownedItem.count({ where: { userId: ann } })).toBe(1);
  });

  it("can't be overspent by buying several things at once", async () => {
    const ann = await playerWithCharacter("ann");
    // Enough for two of these 80-120 point items, not three.
    await setPoints(ann, 210);
    const results = await Promise.all(
      ["hat_cap", "pants_ripped", "acc_vinyl"].map((id) => run(BUY, { id }, ann)),
    );
    expect(results.filter((r) => !r.errors)).toHaveLength(2);
    const profile = await profileOf(ann);
    const spent = await db().pointEntry.aggregate({
      _sum: { amount: true },
      where: { userId: ann },
    });
    expect(profile.points).toBe(210 + spent._sum.amount!);
    expect(profile.points).toBeGreaterThanOrEqual(0);
    expect(await db().ownedItem.count({ where: { userId: ann } })).toBe(2);
  });

  it("puts on only items they own, and takes them off", async () => {
    const ann = await playerWithCharacter("ann");
    expect((await refused(EQUIP, { id: "hat_crown" }, ann)).message).toBe(
      "Get the Crown in the store first.",
    );
    await ok(BUY, { id: "hat_beanie" }, ann);
    await ok(BUY, { id: "shoes_sneaker" }, ann);
    expect((await ok(UNEQUIP, { slot: "HAT" }, ann)).unequipItem.equipped).toEqual({
      hat: null,
      shirt: null,
    });
    expect((await ok(EQUIP, { id: "hat_beanie" }, ann)).equipItem.equipped).toEqual({
      hat: "hat_beanie",
      shirt: null,
      shoes: "shoes_sneaker",
    });

    // Bob's items aren't Ann's.
    const bob = await playerWithCharacter("bob");
    await refused(EQUIP, { id: "hat_beanie" }, bob);
  });
});

describe("deleting an account", () => {
  it("needs the password, then removes the account and everything in it", async () => {
    const { userId } = await signUp(
      { email: "cat@example.com", username: "cat", password: "correct horse" },
      "http://localhost:3000",
    );
    await ok(CREATE, { name: "Cat", character: LOOK }, userId);
    await ok(BUY, { id: "hat_beanie" }, userId);
    await db().pointEntry.create({
      data: { userId, amount: 5, currency: "POINTS", reason: "ADMIN" },
    });

    await expect(deleteAccount(userId, "wrong horse")).rejects.toThrow("That password is wrong");
    expect(await db().user.count({ where: { id: userId } })).toBe(1);

    await deleteAccount(userId, "correct horse");
    expect(await db().user.count({ where: { id: userId } })).toBe(0);
    expect(await db().profile.count({ where: { userId } })).toBe(0);
    expect(await db().ownedItem.count({ where: { userId } })).toBe(0);
    expect(await db().pointEntry.count({ where: { userId } })).toBe(0);
  });

  it("deletes a development sign-in account (no password) outside production", async () => {
    const ann = await newUser("ann");
    await deleteAccount(ann, "");
    expect(await db().user.count()).toBe(0);
  });
});

describe("deleting your own account from Settings (30 days to change your mind)", () => {
  it("hands venues over now, signs you out, and deletes the rest after 30 days", async () => {
    const { userId } = await signUp(
      { email: "dee@example.com", username: "dee", password: "correct horse" },
      "http://localhost:3000",
    );
    await ok(CREATE, { name: "Dee", character: LOOK }, userId);
    await db().venue.create({
      data: {
        id: "dee-bar",
        name: "Dee's Bar",
        latitude: 43.65,
        longitude: -79.4,
        venueType: "bar",
        source: "OSM",
        ownerId: userId,
      },
    });
    const { scheduleAccountDeletion, currentSessionState } =
      await import("../src/server/auth/accounts");
    const { purgeExpired } = await import("../src/server/admin/deletion");

    await expect(scheduleAccountDeletion(userId, "wrong horse")).rejects.toThrow(
      "That password is wrong",
    );
    const when = await scheduleAccountDeletion(userId, "correct horse");
    expect((when.getTime() - Date.now()) / 86_400_000).toBeGreaterThan(29.9);
    // Signed out (and kept out), venue handed over now, account still there.
    expect(await currentSessionState(userId)).toBeNull();
    expect((await db().venue.findUniqueOrThrow({ where: { id: "dee-bar" } })).ownerId).toBeNull();
    expect(await db().user.count({ where: { id: userId } })).toBe(1);

    expect(await purgeExpired()).toBe(0);
    expect(await purgeExpired(new Date(Date.now() + 31 * 86_400_000))).toBe(1);
    expect(await db().user.count({ where: { id: userId } })).toBe(0);
  });

  it("looks deleted to them and everyone else until an admin restores it", async () => {
    const { userId } = await signUp(
      { email: "eve@example.com", username: "eve", password: "correct horse" },
      "http://localhost:3000",
    );
    await ok(CREATE, { name: "Eve", character: LOOK }, userId);
    const friend = await newUser("fay");
    await db().friendship.create({
      data: {
        requesterId: friend,
        addresseeId: userId,
        pairKey: [friend, userId].sort().join(":"),
        status: "ACCEPTED",
        acceptedAt: new Date(),
      },
    });
    const band = await db().artistProfile.create({
      data: { userId, name: "Eve's Band", genre: "jazz" },
    });
    const FRIENDS = `query { friends { playerName } }`;
    expect((await ok(FRIENDS, {}, friend)).friends).toEqual([{ playerName: "Eve" }]);

    const accounts = await import("../src/server/auth/accounts");
    await accounts.scheduleAccountDeletion(userId, "correct horse");

    // Gone for them: signed out, and signing in (right password) says it was deleted.
    expect(await accounts.currentSessionState(userId)).toBeNull();
    expect(await accounts.suspensionFor("eve")).toMatch(
      /^This account was deleted\. Changed your mind\? Email us/,
    );
    // Gone for others: not a friend any more, band page down.
    expect((await ok(FRIENDS, {}, friend)).friends).toEqual([]);
    expect((await db().artistProfile.findUniqueOrThrow({ where: { id: band.id } })).hidden).toBe(
      true,
    );

    // An admin restores it: all back.
    const admin = await newUser("boss");
    await db().user.update({ where: { id: admin }, data: { role: "ADMIN" } });
    const { restoreAccount } = await import("../src/server/admin/players");
    await restoreAccount(admin, userId, "She emailed us");
    expect(await accounts.currentSessionState(userId)).not.toBeNull();
    expect(await accounts.suspensionFor("eve")).toBeNull();
    expect((await ok(FRIENDS, {}, friend)).friends).toEqual([{ playerName: "Eve" }]);
    expect((await db().artistProfile.findUniqueOrThrow({ where: { id: band.id } })).hidden).toBe(
      false,
    );
    await expect(restoreAccount(admin, userId, "Again")).rejects.toThrow(
      "They haven't deleted their account",
    );
  });

  it("signing up again with the same email wipes the old account at once", async () => {
    const first = await signUp(
      { email: "gus@example.com", username: "gus", password: "correct horse" },
      "http://localhost:3000",
    );
    const { scheduleAccountDeletion } = await import("../src/server/auth/accounts");
    await scheduleAccountDeletion(first.userId, "correct horse");
    const second = await signUp(
      { email: "gus@example.com", username: "gus2", password: "another horse" },
      "http://localhost:3000",
    );
    expect(second.userId).not.toBe(first.userId);
    expect(await db().user.count({ where: { id: first.userId } })).toBe(0);
  });
});
