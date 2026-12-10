import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { SEARCH_TEXT_MAX } from "../src/lib/search";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Search (venues, upcoming shows, artist profiles) and the welcome tutorial's "seen" flag. Run
// through the real schema against a throwaway Postgres.

async function run(source: string, variableValues: Record<string, unknown>, userId: string | null) {
  return (await graphql({
    schema,
    source,
    variableValues,
    contextValue: createContext(userId),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as ExecutionResult<Record<string, any>>;
}

async function newPlayer(name: string) {
  const uid = (await recordSignIn(`${name.toLowerCase()}@example.com`, "dev")).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return uid;
}

const SEARCH = `query ($text: String, $genre: String) {
  search(text: $text, genre: $genre) {
    venues { id name }
    events { id title }
    artists { id name }
  }
}`;

async function search(text: string | null, genre: string | null = null) {
  const result = await run(SEARCH, { text, genre }, null);
  expect(result.errors).toBeUndefined();
  const found = result.data!.search;
  return {
    venues: found.venues.map((v: { name: string }) => v.name) as string[],
    events: found.events.map((e: { title: string }) => e.title) as string[],
    artists: found.artists.map((a: { name: string }) => a.name) as string[],
  };
}

const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe("search", () => {
  beforeEach(async () => {
    await seedHandPickedVenues(db());
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const show = (title: string, extra: Record<string, unknown> = {}) =>
      db().event.create({
        data: {
          source: "USER",
          title,
          artistName: "Various",
          venueId: "v1",
          startsAt: inDays(2),
          genres: ["jazz"],
          ...extra,
        },
      });
    await show("Horseshoe Jazz Jam");
    await show("Punk Matinee", { genres: ["punk"], artistName: "The Horseshoe Punks" });
    await show("Old Jazz Night", { startsAt: inDays(-3) });
    await show("Cancelled Jazz", { status: "CANCELLED" });
    await db().venue.update({ where: { id: "v2" }, data: { hidden: true } });
    await show("Jazz at a Hidden Venue", { venueId: "v2" });
    await db().artistProfile.create({
      data: { userId: ann, name: "Horseshoe Hounds", genre: "punk", links: {} },
    });
    await db().artistProfile.create({
      data: { userId: bob, name: "Hidden Horseshoe Band", genre: "jazz", links: {}, hidden: true },
    });
  });

  it("finds venues, upcoming shows and artists by name, never hidden or past ones", async () => {
    const found = await search("horseshoe");
    expect(found.venues).toEqual(["The Horseshoe Tavern"]);
    // Title, artist and venue name all count.
    expect(found.events).toEqual(["Horseshoe Jazz Jam", "Punk Matinee"]);
    expect(found.artists).toEqual(["Horseshoe Hounds"]);

    // Past, cancelled and hidden-venue shows never show up.
    expect((await search("jazz")).events).toEqual(["Horseshoe Jazz Jam"]);
    // Hidden venues don't either.
    expect((await search("massey")).venues).toEqual([]);

    // Venues named for the text come before ones that only have it in their address.
    await db().venue.update({ where: { id: "v3" }, data: { name: "Zed's Queen Bar" } });
    const queen = (await search("queen")).venues;
    expect(queen[0]).toBe("Zed's Queen Bar");
    expect(queen).toContain("The Horseshoe Tavern"); // 370 Queen St W
  });

  it("filters by genre, alone or with text", async () => {
    const jazz = await search(null, "jazz");
    expect(jazz.events).toEqual(["Horseshoe Jazz Jam"]);
    expect(jazz.venues).toEqual([]);
    expect(jazz.artists).toEqual([]);
    const punk = await search("horseshoe", "punk");
    expect(punk.events).toEqual(["Punk Matinee"]);
    expect(punk.artists).toEqual(["Horseshoe Hounds"]);
  });

  it("ignores one-letter searches and refuses bad input", async () => {
    expect(await search("h")).toEqual({ venues: [], events: [], artists: [] });
    expect(await search(null)).toEqual({ venues: [], events: [], artists: [] });
    const long = await run(SEARCH, { text: "x".repeat(SEARCH_TEXT_MAX + 1) }, null);
    expect(long.errors?.[0]?.message).toBe(`Searches are at most ${SEARCH_TEXT_MAX} characters`);
    const genre = await run(SEARCH, { genre: "polka-metal" }, null);
    expect(genre.errors?.[0]?.message).toBe("Pick a genre from the list");
  });
});

describe("the welcome tutorial", () => {
  const SEEN = `{ me { profile { tutorialSeen } } }`;
  const FINISH = `mutation { finishTutorial { id tutorialSeen } }`;

  it("shows until the player finishes or skips it once", async () => {
    const ann = await newPlayer("Ann");
    expect((await run(SEEN, {}, ann)).data!.me.profile.tutorialSeen).toBe(false);
    const finished = await run(FINISH, {}, ann);
    expect(finished.errors).toBeUndefined();
    expect(finished.data!.finishTutorial).toEqual({ id: ann, tutorialSeen: true });
    expect((await run(SEEN, {}, ann)).data!.me.profile.tutorialSeen).toBe(true);
  });

  it("needs a signed-in player", async () => {
    const result = await run(FINISH, {}, null);
    expect(result.errors?.[0]?.extensions.code).toBe("UNAUTHENTICATED");
  });
});

describe("search suggestions", () => {
  const SUGGEST = `{ searchSuggestions { events { title } venues { name } artists { name } } }`;

  it("recommends this week's shows (favourite genres first), busy venues and playing artists", async () => {
    await seedHandPickedVenues(db());
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    await db().profile.update({ where: { userId: ann }, data: { favoriteGenres: ["punk"] } });
    const show = (title: string, extra: Record<string, unknown> = {}) =>
      db().event.create({
        data: {
          source: "USER",
          title,
          artistName: title,
          venueId: "v1",
          startsAt: inDays(1),
          genres: ["jazz"],
          ...extra,
        },
      });
    const big = await show("Big Jazz Night");
    await show("Small Punk Show", { genres: ["punk"], venueId: "v3" });
    await show("Next Month", { startsAt: inDays(30), venueId: "v4" });
    await show("Called Off", { status: "CANCELLED", venueId: "v5" });
    await db().rsvp.create({ data: { userId: bob, eventId: big.id } });
    const band = await db().artistProfile.create({
      data: { userId: bob, name: "Bob's Band", genre: "jazz", links: {} },
    });
    await db().lineupSlot.create({
      data: { eventId: big.id, artistId: band.id, status: "CONFIRMED" },
    });
    await db().artistProfile.create({
      data: { userId: ann, name: "Hidden Act", genre: "punk", links: {}, hidden: true },
    });

    const forAnn = (await run(SUGGEST, {}, ann)).data!.searchSuggestions;
    expect(forAnn.events.map((e: { title: string }) => e.title)).toEqual([
      "Small Punk Show",
      "Big Jazz Night",
    ]);
    expect(forAnn.venues.map((v: { name: string }) => v.name)).toEqual([
      "The Horseshoe Tavern",
      expect.any(String),
    ]);
    expect(forAnn.artists.map((a: { name: string }) => a.name)).toEqual(["Bob's Band"]);

    // Signed out: the biggest crowd first.
    const anyone = (await run(SUGGEST, {}, null)).data!.searchSuggestions;
    expect(anyone.events[0].title).toBe("Big Jazz Night");
  });
});
