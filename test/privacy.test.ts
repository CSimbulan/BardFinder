import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { activityOf, lastSeenText } from "../src/lib/activity";
import { payText } from "../src/lib/venue-forms";
import { deleteAccount, recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Sharing your location (off by default), the admins' notice when a venue owner deletes their
// account, and the owner activity ticker. Run through the real schema against a throwaway Postgres.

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

async function newUser(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev", options)).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return uid;
}

async function befriend(a: string, b: string) {
  await db().friendship.create({
    data: {
      requesterId: a,
      addresseeId: b,
      pairKey: [a, b].sort().join(":"),
      status: "ACCEPTED",
      acceptedAt: new Date(),
    },
  });
}

const SHARING = `{ shareLocation }`;
const SET = `mutation ($on: Boolean!) { setShareLocation(on: $on) }`;
const UPDATE = `mutation ($latitude: Float!, $longitude: Float!) { updateSharedLocation(latitude: $latitude, longitude: $longitude) }`;
const SEEN = `{ sharedLocations { latitude longitude player { playerName } } }`;
const HERE = { latitude: 43.6532, longitude: -79.3832 };

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("sharing your location", () => {
  it("is off until you turn it on, and only friends and admins see you", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const stranger = await newUser("cat");
    const admin = await newUser("boss", { admin: true });
    await befriend(ann, bob);

    // Off by default: nothing is stored, and sending a position is refused.
    expect((await ok(SHARING, {}, ann)).shareLocation).toBe(false);
    expect(await refused(UPDATE, HERE, ann)).toBe("Turn on Share My Location in Settings first");
    expect(await db().sharedLocation.count()).toBe(0);

    await ok(SET, { on: true }, ann);
    expect((await ok(SHARING, {}, ann)).shareLocation).toBe(true);
    expect((await ok(UPDATE, HERE, ann)).updateSharedLocation).toBe(true);
    expect(await refused(UPDATE, { latitude: 200, longitude: 0 }, ann)).toBe(
      "That isn't a real place",
    );

    const annThere = [{ ...HERE, player: { playerName: "ann" } }];
    expect((await ok(SEEN, {}, bob)).sharedLocations).toEqual(annThere);
    expect((await ok(SEEN, {}, admin)).sharedLocations).toEqual(annThere);
    expect((await ok(SEEN, {}, stranger)).sharedLocations).toEqual([]);
    expect((await ok(SEEN, {}, ann)).sharedLocations).toEqual([]);

    // An old position isn't shown.
    await db().sharedLocation.update({
      where: { userId: ann },
      data: { updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    });
    expect((await ok(SEEN, {}, bob)).sharedLocations).toEqual([]);

    // Turning it off deletes where they were.
    await ok(UPDATE, HERE, ann);
    await ok(SET, { on: false }, ann);
    expect(await db().sharedLocation.count()).toBe(0);
    expect((await ok(SEEN, {}, bob)).sharedLocations).toEqual([]);
  });
});

describe("deleting an account that runs venues", () => {
  it("tells the admins which venues and the email, so they can say it'll go within a week", async () => {
    const owner = await newUser("olivia");
    const admin = await newUser("boss", { admin: true });
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
    const venue = await db().venue.findUniqueOrThrow({ where: { id: "v1" } });

    await deleteAccount(owner, null);
    const [notice] = await db().notification.findMany({ where: { userId: admin } });
    expect(notice).toMatchObject({ kind: "ACCOUNT_DELETED", link: "/admin" });
    expect(notice!.body).toContain(venue.name);
    expect(notice!.body).toContain("olivia@example.com");
    expect(notice!.body).toContain("within a week");

    // Someone who ran nothing: no notice.
    const ann = await newUser("ann");
    await deleteAccount(ann, null);
    expect(await db().notification.count({ where: { userId: admin } })).toBe(1);
  });
});

describe("the owner activity ticker and slot pay", () => {
  it("goes yellow after a quiet month and red after three", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
    expect(activityOf(ago(2), now)).toBe("ACTIVE");
    expect(activityOf(ago(45), now)).toBe("QUIET");
    expect(activityOf(ago(120), now)).toBe("INACTIVE");
    expect(activityOf(null, now)).toBe("INACTIVE");
    expect(lastSeenText(ago(0.2), now)).toBe("today");
    expect(lastSeenText(ago(3), now)).toBe("3 days ago");
    expect(lastSeenText(null, now)).toBe("never");
  });

  it("puts a $ on a bare amount and leaves words alone", () => {
    expect(payText("150")).toBe("$150");
    expect(payText("150.50")).toBe("$150.50");
    expect(payText("$150")).toBe("$150");
    expect(payText("door split")).toBe("door split");
  });
});
