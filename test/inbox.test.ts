import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { outbox } from "../src/server/email";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { emailNotice, notify } from "../src/server/notify";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// The Inbox (notices and requests) and who runs a venue, through the real schema.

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

async function newUser(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev", options)).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name[0]!.toUpperCase() + name.slice(1) },
  });
  return uid;
}

const INBOX = `{
  inboxUnread
  venueManagerInvites { id venue { id name } }
  notifications { title body link read kind }
}`;
const INVITE = `mutation ($venueId: ID!, $who: String!) {
  inviteVenueManager(venueId: $venueId, who: $who) {
    id pendingManagerInvite { to { playerName } toAccount { username email } }
  }
}`;
const ANSWER = `mutation ($id: ID!, $accept: Boolean!) {
  respondToVenueManagerInvite(id: $id, accept: $accept) { id }
}`;
const VENUE = `query ($id: ID!) {
  venue(id: $id) {
    hasManager managedByMe
    owner { id playerName }
    ownerAccount { username email }
    pendingManagerInvite { id }
  }
}`;

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("venue manager requests", () => {
  it("goes to the player's Inbox, and they run the venue once they accept", async () => {
    const admin = await newUser("boss", { admin: true });
    const ann = await newUser("ann");
    const bob = await newUser("bob");

    const { inviteVenueManager: v } = await ok(INVITE, { venueId: "v1", who: "ann" }, admin);
    expect(v.pendingManagerInvite.to.playerName).toBe("Ann");
    expect(v.pendingManagerInvite.toAccount).toEqual({ username: "ann", email: "ann@example.com" });

    const inbox = await ok(INBOX, {}, ann);
    expect(inbox.inboxUnread).toBe(1);
    expect(inbox.venueManagerInvites).toHaveLength(1);
    const inviteId = inbox.venueManagerInvites[0].id;

    // Only Ann can answer it.
    expect((await refused(ANSWER, { id: inviteId, accept: true }, bob)).code).toBe("NOT_FOUND");
    await ok(ANSWER, { id: inviteId, accept: true }, ann);
    expect((await refused(ANSWER, { id: inviteId, accept: true }, ann)).code).toBe("NOT_FOUND");

    // Everyone sees who runs it; only admins see the account.
    const seen = (await ok(VENUE, { id: "v1" }, bob)).venue;
    expect(seen).toMatchObject({ hasManager: true, owner: { id: ann, playerName: "Ann" } });
    expect(seen.ownerAccount).toBeNull();
    expect((await ok(VENUE, { id: "v1" }, admin)).venue.ownerAccount.username).toBe("ann");
    expect((await ok(VENUE, { id: "v1" }, ann)).venue.managedByMe).toBe(true);

    // The admin hears back.
    const adminInbox = await ok(INBOX, {}, admin);
    expect(adminInbox.notifications[0].title).toBe("Ann runs The Horseshoe Tavern now");
  });

  it("replaces a waiting request, tells the old manager, and can be declined", async () => {
    const admin = await newUser("boss", { admin: true });
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: ann } });

    expect((await refused(INVITE, { venueId: "v1", who: "ann" }, admin)).message).toBe(
      "They already run this venue",
    );
    await ok(INVITE, { venueId: "v1", who: "bob@example.com" }, admin);
    await ok(INVITE, { venueId: "v1", who: "BOB" }, admin);
    expect(await db().venueManagerInvite.count({ where: { venueId: "v1" } })).toBe(1);

    const [invite] = (await ok(INBOX, {}, bob)).venueManagerInvites;
    await ok(ANSWER, { id: invite.id, accept: true }, bob);
    expect((await ok(VENUE, { id: "v1" }, bob)).venue.managedByMe).toBe(true);
    const annInbox = await ok(INBOX, {}, ann);
    expect(annInbox.notifications[0]).toMatchObject({
      kind: "VENUE_MANAGER",
      title: "The Horseshoe Tavern has a new manager",
      link: "/venue/v1",
      read: false,
    });

    // A declined request changes nothing.
    await ok(INVITE, { venueId: "v1", who: "ann" }, admin);
    const [again] = (await ok(INBOX, {}, ann)).venueManagerInvites;
    await ok(ANSWER, { id: again.id, accept: false }, ann);
    expect((await ok(VENUE, { id: "v1" }, ann)).venue).toMatchObject({
      managedByMe: false,
      owner: { playerName: "Bob" },
    });
    expect((await ok(INBOX, {}, admin)).notifications[0].title).toBe(
      "Ann said no to The Horseshoe Tavern",
    );
  });

  it("lets admins list owners, take back a request and remove a manager", async () => {
    const admin = await newUser("boss", { admin: true });
    const ann = await newUser("ann");
    await db().venue.update({ where: { id: "v2" }, data: { ownerId: ann } });
    await ok(INVITE, { venueId: "v3", who: "ann" }, admin);

    const LIST = `query ($search: String) { adminVenueOwners(search: $search) { id } }`;
    expect((await refused(LIST, {}, ann)).code).toBe("FORBIDDEN");
    const ids = (await ok(LIST, {}, admin)).adminVenueOwners.map((v: { id: string }) => v.id);
    expect(ids.sort()).toEqual(["v2", "v3"]);

    await ok(`mutation { cancelVenueManagerInvite(venueId: "v3") { id } }`, {}, admin);
    expect((await ok(INBOX, {}, ann)).venueManagerInvites).toEqual([]);

    await ok(`mutation { removeVenueManager(venueId: "v2") { id } }`, {}, admin);
    expect((await ok(VENUE, { id: "v2" }, ann)).venue.owner).toBeNull();
    expect((await ok(INBOX, {}, ann)).notifications[0].kind).toBe("VENUE_MANAGER");
  });
});

describe("notices", () => {
  it("are read once marked, newest first, and only by their player", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    await notify([ann], { kind: "EVENT_CHANGED", title: "First", body: "One" });
    await notify([ann, ann], { kind: "EVENT_CHANGED", title: "Second", body: "Two", link: "/" });
    const inbox = await ok(INBOX, {}, ann);
    expect(inbox.inboxUnread).toBe(2);
    expect(inbox.notifications.map((n: { title: string }) => n.title)).toEqual(["Second", "First"]);
    expect((await ok(INBOX, {}, bob)).notifications).toEqual([]);
    expect((await ok(`mutation { markInboxRead }`, {}, ann)).markInboxRead).toBe(2);
    expect((await ok(INBOX, {}, ann)).inboxUnread).toBe(0);
    expect((await refused(INBOX, {}, null)).code).toBe("UNAUTHENTICATED");
  });

  it("pop up the newest unread one while the app is open", async () => {
    const ann = await newUser("ann");
    const LATEST = `{ latestNotice { title link } }`;
    expect((await ok(LATEST, {}, ann)).latestNotice).toBeNull();
    expect((await ok(LATEST, {}, null)).latestNotice).toBeNull();
    await notify([ann], { kind: "EVENT_CHANGED", title: "Older", body: "One" });
    await new Promise((r) => setTimeout(r, 5));
    await notify([ann], {
      kind: "EVENT_CANCELLED",
      title: "Punk Night is cancelled",
      body: "Two",
      link: "/event/e1",
    });
    expect((await ok(LATEST, {}, ann)).latestNotice).toEqual({
      title: "Punk Night is cancelled",
      link: "/event/e1",
    });
    await ok(`mutation { markInboxRead }`, {}, ann);
    expect((await ok(LATEST, {}, ann)).latestNotice).toBeNull();
  });

  it("email only players with a confirmed address", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    await db().user.update({ where: { id: bob }, data: { emailVerifiedAt: null } });
    outbox.length = 0;
    await emailNotice([ann, bob], {
      kind: "EVENT_CHANGED",
      title: "New time for Punk Night",
      body: "It starts at 9:00 PM now.",
      link: "/event/e1",
    });
    expect(outbox.map((e) => [e.to, e.subject])).toEqual([
      ["ann@example.com", "New time for Punk Night"],
    ]);
    expect(outbox[0]!.text).toContain("/event/e1");
  });
});
