import { graphql, type ExecutionResult } from "graphql";
import { describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { findLink } from "../src/server/links";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Link names for bands, venues and hosts, through the real schema against a throwaway Postgres.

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
  return result.errors![0]!.message;
}

async function newUser(name: string) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev")).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return uid;
}

const SET = `mutation ($kind: HandleKind!, $id: ID, $name: String) {
  setHandle(kind: $kind, id: $id, name: $name)
}`;
const PROBLEM = `query ($name: String!) { handleProblem(name: $name) }`;
const PATH = `query ($text: String!) { linkPath(text: $text) }`;

describe("link names", () => {
  it("let a band pick one, first come first served, and open its page", async () => {
    const ann = await newUser("Ann");
    const bo = await newUser("Bo");
    const band = await db().artistProfile.create({
      data: { userId: ann, name: "The Rainbirds", genre: "indie" },
    });
    const other = await db().artistProfile.create({
      data: { userId: bo, name: "Rainbirds Tribute", genre: "indie" },
    });

    expect((await ok(PROBLEM, { name: "The Rainbirds" }, ann)).handleProblem).toBeNull();
    expect(
      (await ok(SET, { kind: "ARTIST", id: band.id, name: "The Rainbirds" }, ann)).setHandle,
    ).toBe("the-rainbirds");
    expect(await findLink("the-rainbirds")).toEqual({
      kind: "artist",
      path: `/artists/${band.id}`,
    });
    expect((await ok(PATH, { text: "@The-Rainbirds" }, bo)).linkPath).toBe(`/artists/${band.id}`);

    // Taken, someone else's band, and app pages.
    expect((await ok(PROBLEM, { name: "the-rainbirds" }, bo)).handleProblem).toBe(
      "That name is taken",
    );
    expect(await refused(SET, { kind: "ARTIST", id: other.id, name: "the-rainbirds" }, bo)).toBe(
      "That name is taken",
    );
    expect(await refused(SET, { kind: "ARTIST", id: band.id, name: "bo-band" }, bo)).toBeTruthy();
    expect(await refused(SET, { kind: "ARTIST", id: other.id, name: "discover" }, bo)).toBe(
      "That name is taken",
    );

    // Changing frees the old name; removing frees it too.
    await ok(SET, { kind: "ARTIST", id: band.id, name: "rainbirds" }, ann);
    expect(await findLink("the-rainbirds")).toBeNull();
    await ok(SET, { kind: "ARTIST", id: band.id, name: null }, ann);
    expect(await findLink("rainbirds")).toBeNull();
  });

  it("let a venue's manager pick one", async () => {
    const owner = await newUser("Owner");
    const stranger = await newUser("Stranger");
    await db().venue.create({
      data: {
        id: "v1",
        name: "Horseshoe",
        latitude: 43.649,
        longitude: -79.396,
        venueType: "bar",
        source: "USER",
        ownerId: owner,
      },
    });
    expect(await refused(SET, { kind: "VENUE", id: "v1", name: "horseshoe" }, stranger)).toBe(
      "Not allowed",
    );
    await ok(SET, { kind: "VENUE", id: "v1", name: "horseshoe" }, owner);
    expect((await ok(PATH, { text: "horseshoe" }, stranger)).linkPath).toBe("/venue/v1");
  });

  it("are for hosts once they've hosted a show", async () => {
    const maya = await newUser("Maya");
    expect(await refused(SET, { kind: "HOST", name: "maya" }, maya)).toMatch(/Host a show first/);
    await db().venue.create({
      data: {
        id: "popup-maya",
        name: "Back Lot",
        latitude: 43.65,
        longitude: -79.4,
        venueType: "popup",
        source: "USER",
        ownerId: maya,
      },
    });
    const startsAt = new Date(Date.now() + 86_400_000);
    const show = await db().event.create({
      data: {
        source: "USER",
        status: "ACTIVE",
        venueId: "popup-maya",
        approvedVenueId: "popup-maya",
        createdById: maya,
        title: "Back Lot Night",
        artistName: "Back Lot Night",
        startsAt,
        genres: ["indie"],
      },
    });
    await ok(SET, { kind: "HOST", name: "maya" }, maya);
    expect(await findLink("maya")).toEqual({ kind: "host", hostId: maya, name: "maya" });
    const page = await ok(
      `query ($id: ID!) { hostName(hostId: $id) hostShows(hostId: $id) { id } }`,
      { id: maya },
      maya,
    );
    expect(page).toEqual({ hostName: "Maya", hostShows: [{ id: show.id }] });
  });
});
