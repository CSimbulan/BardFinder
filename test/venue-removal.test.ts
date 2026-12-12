import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { deleteAccount, recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { outbox } from "../src/server/email";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Venues whose manager deleted their account: the choice in the Delete Account dialog, and the
// admins' Keep, Give to Someone and Delete. Run through the real schema against a throwaway
// Postgres. v1 and v2 are hand-picked (synced) venues; user-pop is one added through Add Venue.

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

const WAITING = `{ venuesAwaitingRemoval { id name pendingRemoval { formerUsername formerEmail overdue addedByPlayer deadline requestedAt } } }`;
const KEEP = `mutation ($venueId: ID!) { keepVenue(venueId: $venueId) { id hidden hasManager } }`;
const DELETE = `mutation ($venueId: ID!) { deleteVenue(venueId: $venueId) }`;
const HIDDEN = `{ hiddenVenues { id } }`;

beforeEach(async () => {
  await seedHandPickedVenues(db());
  await db().venue.create({
    data: {
      id: "user-pop",
      name: "Basement Pop-Up",
      latitude: 43.65,
      longitude: -79.38,
      venueType: "popup",
      source: "USER",
    },
  });
});

/** Olivia runs v1, v2 and user-pop. */
async function owner() {
  const olivia = await newUser("olivia");
  await db().venue.updateMany({
    where: { id: { in: ["v1", "v2", "user-pop"] } },
    data: { ownerId: olivia },
  });
  return olivia;
}

const venue = (id: string) => db().venue.findUnique({ where: { id } });

describe("deleting an account that runs venues", () => {
  it("leaves every venue to the admins when no choice is made, off the map, and emails them", async () => {
    const olivia = await owner();
    const admin = await newUser("boss", { admin: true });
    await db().user.update({ where: { id: olivia }, data: { emailVerifiedAt: new Date() } });

    await deleteAccount(olivia, null);

    for (const id of ["v1", "v2", "user-pop"]) {
      expect(await venue(id)).toMatchObject({
        ownerId: null,
        hidden: true,
        formerOwnerUsername: "olivia",
        formerOwnerEmail: "olivia@example.com",
      });
      expect((await venue(id))!.removalRequestedAt).not.toBeNull();
    }
    const [notice] = await db().notification.findMany({ where: { userId: admin } });
    expect(notice).toMatchObject({ kind: "ACCOUNT_DELETED", link: "/admin?tab=removals" });
    expect(notice!.body).toContain("They've been emailed at olivia@example.com");

    const email = outbox.find((e) => e.to === "olivia@example.com");
    expect(email?.text).toContain("within a week");
    expect(email?.text).toContain("Basement Pop-Up");

    // The admin sees them waiting, with who left them; deleting them is a week off.
    const { venuesAwaitingRemoval } = await ok(WAITING, {}, admin);
    expect(venuesAwaitingRemoval.map((v: { id: string }) => v.id).sort()).toEqual([
      "user-pop",
      "v1",
      "v2",
    ]);
    const pop = venuesAwaitingRemoval.find((v: { id: string }) => v.id === "user-pop");
    expect(pop.pendingRemoval).toMatchObject({
      formerUsername: "olivia",
      formerEmail: "olivia@example.com",
      overdue: false,
      addedByPlayer: true,
    });
    expect(
      new Date(pop.pendingRemoval.deadline).getTime() -
        new Date(pop.pendingRemoval.requestedAt).getTime(),
    ).toBe(7 * 86_400_000);
    // Not mixed in with venues an admin hid.
    expect((await ok(HIDDEN, {}, admin)).hiddenVenues).toEqual([]);
  });

  it("does what the manager chose for each venue", async () => {
    const olivia = await owner();
    const admin = await newUser("boss", { admin: true });

    await db().user.update({ where: { id: olivia }, data: { emailVerifiedAt: null } });

    await deleteAccount(olivia, null, { v1: "KEEP", "user-pop": "DELETE", v2: "ADMIN" });

    expect(await venue("v1")).toMatchObject({
      ownerId: null,
      hidden: false,
      removalRequestedAt: null,
    });
    expect(await venue("user-pop")).toBeNull();
    expect(await venue("v2")).toMatchObject({ hidden: true, formerOwnerUsername: "olivia" });

    const [notice] = await db().notification.findMany({ where: { userId: admin } });
    expect(notice!.body).toContain("They left Massey Hall to the admins");
    expect(notice!.body).toContain("kept");
    expect(notice!.body).toContain("removed Basement Pop-Up");
    // Unconfirmed address: not emailed.
    expect(notice!.body).toContain("wasn't confirmed");
    expect(outbox).toEqual([]);
  });

  it("treats an unknown choice as leaving it to the admins", async () => {
    const olivia = await owner();
    await deleteAccount(olivia, null, { v1: "BURN" as never });
    expect((await venue("v1"))!.removalRequestedAt).not.toBeNull();
  });

  it("sends no admin notice or email when the manager kept or deleted everything", async () => {
    const olivia = await owner();
    const admin = await newUser("boss", { admin: true });
    await deleteAccount(olivia, null, { v1: "KEEP", v2: "KEEP", "user-pop": "KEEP" });
    const [notice] = await db().notification.findMany({ where: { userId: admin } });
    expect(notice!.link).toBe("/admin");
    expect(outbox).toEqual([]);
  });
});

describe("the admins' choices for a venue left to them", () => {
  async function leftToAdmins() {
    const olivia = await owner();
    await deleteAccount(olivia, null);
    return newUser("boss", { admin: true });
  }

  it("are for admins only", async () => {
    await leftToAdmins();
    const ann = await newUser("ann");
    expect(await refused(WAITING, {}, ann)).toMatch(/admin/i);
    expect(await refused(KEEP, { venueId: "v1" }, ann)).toMatch(/admin/i);
    expect(await refused(DELETE, { venueId: "v1" }, ann)).toMatch(/admin/i);
    expect(await refused(DELETE, { venueId: "v1" }, null)).toBeTruthy();
    const { venue: seen } = await ok(
      `query ($id: ID!) { venue(id: $id) { pendingRemoval { formerEmail } } }`,
      { id: "v1" },
      ann,
    );
    expect(seen?.pendingRemoval ?? null).toBeNull();
    expect((await venue("v1"))!.removalRequestedAt).not.toBeNull();
  });

  it("Keep Venue puts it back on the map with no manager", async () => {
    const admin = await leftToAdmins();
    const { keepVenue } = await ok(KEEP, { venueId: "v1" }, admin);
    expect(keepVenue).toEqual({ id: "v1", hidden: false, hasManager: false });
    expect(await venue("v1")).toMatchObject({
      removalRequestedAt: null,
      formerOwnerEmail: null,
      formerOwnerUsername: null,
    });
    // Only venues left to the admins.
    expect(await refused(KEEP, { venueId: "v1" }, admin)).toMatch(/isn't waiting/);
    expect(await refused(DELETE, { venueId: "v1" }, admin)).toMatch(/isn't waiting/);
  });

  it("Delete removes an added venue for good and hides a synced one", async () => {
    const admin = await leftToAdmins();
    expect((await ok(DELETE, { venueId: "user-pop" }, admin)).deleteVenue).toBe(true);
    expect(await venue("user-pop")).toBeNull();

    expect((await ok(DELETE, { venueId: "v2" }, admin)).deleteVenue).toBe(false);
    expect(await venue("v2")).toMatchObject({
      hidden: true,
      ownerId: null,
      removalRequestedAt: null,
      formerOwnerEmail: null,
    });
    expect((await ok(HIDDEN, {}, admin)).hiddenVenues).toEqual([{ id: "v2" }]);
    expect(await refused(DELETE, { venueId: "nope" }, admin)).toMatch(/not found/i);
  });

  it("Give to Someone: once they accept it's theirs and back on the map", async () => {
    const admin = await leftToAdmins();
    const back = await newUser("olivia2");
    await ok(
      `mutation ($venueId: ID!, $who: String!) { inviteVenueManager(venueId: $venueId, who: $who) { id } }`,
      { venueId: "v1", who: "olivia2" },
      admin,
    );
    // Still waiting until they answer.
    expect((await venue("v1"))!.hidden).toBe(true);
    const invite = await db().venueManagerInvite.findFirstOrThrow({ where: { userId: back } });
    await ok(
      `mutation ($id: ID!) { respondToVenueManagerInvite(id: $id, accept: true) { id } }`,
      { id: invite.id },
      back,
    );
    expect(await venue("v1")).toMatchObject({
      ownerId: back,
      hidden: false,
      removalRequestedAt: null,
      formerOwnerUsername: null,
    });
    const { venuesAwaitingRemoval } = await ok(WAITING, {}, admin);
    expect(venuesAwaitingRemoval.map((v: { id: string }) => v.id)).not.toContain("v1");
  });

  it("marks a venue overdue once the week is up, and does nothing else", async () => {
    const admin = await leftToAdmins();
    await db().venue.update({
      where: { id: "v1" },
      data: { removalRequestedAt: new Date(Date.now() - 8 * 86_400_000) },
    });
    const { venuesAwaitingRemoval } = await ok(WAITING, {}, admin);
    expect(venuesAwaitingRemoval[0]).toMatchObject({ id: "v1", pendingRemoval: { overdue: true } });
    expect(await venue("v1")).not.toBeNull();
  });
});
