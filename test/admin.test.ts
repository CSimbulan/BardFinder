import { graphql, type ExecutionResult } from "graphql";
import { describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// The admin look-up through the real schema against a throwaway Postgres.

async function run(source: string, variableValues: Record<string, unknown>, userId: string | null) {
  return (await graphql({
    schema,
    source,
    variableValues,
    contextValue: createContext(userId),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as ExecutionResult<Record<string, any>>;
}

const SEARCH = `query ($text: String!) {
  adminSearch(text: $text) {
    venues { kind id title flags }
    shows { kind id title flags }
    players { kind id title subtitle }
    bands { kind id title }
  }
}`;
const RECORD = `query ($kind: String!, $id: ID!) {
  adminRecord(kind: $kind, id: $id) {
    title flags publicPath
    facts { label value link { kind id } }
    lists { title items { id title } }
  }
}`;

async function newUser(name: string, admin = false) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev")).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  if (admin) await db().user.update({ where: { id: uid }, data: { role: "ADMIN" } });
  return uid;
}

async function setUp() {
  const admin = await newUser("boss", true);
  const maya = await newUser("maya");
  const venue = await db().venue.create({
    data: {
      id: "user/lookup-hall",
      name: "Lookup Hall",
      latitude: 43.65,
      longitude: -79.4,
      venueType: "bar",
      source: "USER",
      hidden: true,
      ownerId: maya,
    },
  });
  await db().handle.create({ data: { name: "lookuphall", venueId: venue.id } });
  const show = await db().event.create({
    data: {
      source: "USER",
      title: "Lookup Night",
      artistName: "The Finders",
      venueId: venue.id,
      startsAt: new Date(Date.now() + 86_400_000),
      createdById: maya,
      showCode: "k7q3",
    },
  });
  const band = await db().artistProfile.create({
    data: { userId: maya, name: "The Finders", genre: "Indie" },
  });
  return { admin, maya, venue, show, band };
}

describe("admin look-up", () => {
  it("is for admins only", async () => {
    const { maya } = await setUp();
    const result = await run(SEARCH, { text: "lookup" }, maya);
    expect(result.errors?.[0]?.message).toBe("Admins only");
    expect((await run(RECORD, { kind: "venue", id: "x" }, null)).errors).toHaveLength(1);
  });

  it("finds hidden venues, shows by code, players and bands", async () => {
    const { admin, venue, show, band, maya } = await setUp();
    const found = (await run(SEARCH, { text: "lookup" }, admin)).data!.adminSearch;
    expect(found.venues).toEqual([
      { kind: "venue", id: venue.id, title: "Lookup Hall", flags: ["Hidden"] },
    ]);
    expect(found.shows.map((s: { id: string }) => s.id)).toEqual([show.id]);

    const byCode = (await run(SEARCH, { text: "K7Q3" }, admin)).data!.adminSearch;
    expect(byCode.shows[0].id).toBe(show.id);

    const byLink = (await run(SEARCH, { text: "bard.website/lookuphall" }, admin)).data!
      .adminSearch;
    expect(byLink.venues[0].id).toBe(venue.id);

    const bands = (await run(SEARCH, { text: "finders" }, admin)).data!.adminSearch;
    expect(bands.bands[0].id).toBe(band.id);

    const friendCode = (await db().profile.findUniqueOrThrow({ where: { userId: maya } }))
      .friendCode;
    const byFriend = (await run(SEARCH, { text: friendCode }, admin)).data!.adminSearch;
    expect(byFriend.players[0].id).toBe(maya);
  });

  it("matches an email only when it's typed whole", async () => {
    const { admin, maya } = await setUp();
    const whole = (await run(SEARCH, { text: "MAYA@example.com" }, admin)).data!.adminSearch;
    expect(whole.players.map((p: { id: string }) => p.id)).toEqual([maya]);
    const part = (await run(SEARCH, { text: "example.com" }, admin)).data!.adminSearch;
    expect(part.players).toEqual([]);
    const one = (await run(SEARCH, { text: "m" }, admin)).data!.adminSearch;
    expect(one).toEqual({ venues: [], shows: [], players: [], bands: [] });
  });

  it("shows a page of facts, with the email part-hidden", async () => {
    const { admin, maya, venue, show } = await setUp();
    const v = (await run(RECORD, { kind: "venue", id: venue.id }, admin)).data!.adminRecord;
    expect(v.title).toBe("Lookup Hall");
    expect(v.facts).toContainEqual({
      label: "Runs it",
      value: "maya",
      link: { kind: "player", id: maya },
    });
    expect(v.lists[0].items[0].id).toBe(show.id);

    const p = (await run(RECORD, { kind: "player", id: maya }, admin)).data!.adminRecord;
    expect(p.facts).toContainEqual({ label: "Email", value: "m•••@example.com", link: null });
    expect(JSON.stringify(p)).not.toContain("maya@example.com");

    const gone = await run(RECORD, { kind: "show", id: "nope" }, admin);
    expect(gone.data!.adminRecord).toBeNull();
    expect((await run(RECORD, { kind: "user", id: maya }, admin)).errors?.[0]?.message).toBe(
      "Unknown kind",
    );
  });
});
