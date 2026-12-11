import { graphql, type ExecutionResult } from "graphql";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, torontoDay } from "../src/lib/toronto-time";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { outbox } from "../src/server/email";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { SUPPORT_REQUESTS_OPEN_MAX } from "../src/server/graphql/support";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Support requests (asking BardFinder to look at something, answered in stages by admins) and
// the requests and answers that reach the Inbox: Request to Play, venue claims and friends.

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

const SEND = `mutation ($kind: SupportRequestKind!, $venueId: ID, $message: String!) {
  sendSupportRequest(kind: $kind, venueId: $venueId, message: $message) { id status kind venue { id } }
}`;
const ANSWER = `mutation ($id: ID!, $status: SupportRequestStatus!, $note: String, $giveVenueBack: Boolean) {
  answerSupportRequest(id: $id, status: $status, note: $note, giveVenueBack: $giveVenueBack) { id status adminNote }
}`;
const MINE = `{ mySupportRequests { id status adminNote venue { name } } }`;
const QUEUE = `{ supportRequests { id status message from { playerName } fromAccount { username email } } }`;
const UNREAD = `{ inboxUnread }`;
const NOTICES = `{ notifications { kind title body link } }`;
const REMOVE = `mutation ($venueId: ID!) { removeVenueManager(venueId: $venueId) { id } }`;
const OWNER = `query ($id: ID!) { venue(id: $id) { owner { playerName } } }`;

const latestNotice = async (userId: string) =>
  (await ok(NOTICES, {}, userId)).notifications[0] as {
    kind: string;
    title: string;
    body: string;
    link: string;
  };

beforeEach(async () => {
  await seedHandPickedVenues(db());
  outbox.length = 0;
  vi.stubEnv("SUPPORT_EMAILS", "Help@bard.example, boss@bard.example");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("support requests", () => {
  it("lets a removed manager ask for a review, and an admin give the venue back in stages", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("admin", { admin: true });
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: ann } });
    await ok(REMOVE, { venueId: "v1" }, admin);

    // The notice opens the review form for that venue.
    expect(await latestNotice(ann)).toMatchObject({
      kind: "VENUE_MANAGER",
      link: "/help?venue=v1",
    });

    const unreadBefore = (await ok(UNREAD, {}, admin)).inboxUnread;
    const message = "I still run the Horseshoe, please put it back.";
    const { sendSupportRequest: sent } = await ok(
      SEND,
      { kind: "VENUE_REMOVED", venueId: "v1", message },
      ann,
    );
    expect(sent).toMatchObject({ status: "OPEN", kind: "VENUE_REMOVED", venue: { id: "v1" } });
    expect(await latestNotice(ann)).toMatchObject({
      kind: "SUPPORT",
      title: "We got your request",
    });
    expect(
      (await refused(SEND, { kind: "VENUE_REMOVED", venueId: "v1", message }, ann)).message,
    ).toMatch(/already asked about this venue/);

    // Admins see it in their Inbox; the support addresses get an email that replies to Ann.
    expect((await ok(UNREAD, {}, admin)).inboxUnread).toBe(unreadBefore + 1);
    expect((await ok(QUEUE, {}, admin)).supportRequests).toEqual([
      {
        id: sent.id,
        status: "OPEN",
        message,
        from: { playerName: "Ann" },
        fromAccount: { username: expect.any(String), email: "ann@example.com" },
      },
    ]);
    await vi.waitFor(() => expect(outbox).toHaveLength(2));
    expect(outbox.map((e) => e.to).sort()).toEqual(["boss@bard.example", "help@bard.example"]);
    expect(outbox[0]).toMatchObject({ replyTo: "ann@example.com" });
    expect(outbox[0]!.subject).toMatch(/Ann lost The Horseshoe Tavern/);
    expect(outbox[0]!.text).toContain(message);
    expect((await refused(QUEUE, {}, ann)).code).toBe("FORBIDDEN");
    expect((await refused(ANSWER, { id: sent.id, status: "LOOKING" }, ann)).code).toBe("FORBIDDEN");

    // Looking Into It: Ann hears, and it stays in the queue.
    await ok(ANSWER, { id: sent.id, status: "LOOKING", note: "Checking with the venue." }, admin);
    expect(await latestNotice(ann)).toMatchObject({
      title: "We're looking into your request",
      body: "Checking with the venue.",
    });
    expect((await ok(QUEUE, {}, admin)).supportRequests[0].status).toBe("LOOKING");

    // Giving it back makes her the manager again and closes the request.
    await ok(ANSWER, { id: sent.id, status: "RESOLVED", giveVenueBack: true }, admin);
    expect((await ok(OWNER, { id: "v1" }, ann)).venue.owner).toEqual({ playerName: "Ann" });
    expect(await latestNotice(ann)).toMatchObject({
      kind: "VENUE_MANAGER",
      title: "You run The Horseshoe Tavern again",
      link: "/venue/v1",
    });
    expect((await ok(MINE, {}, ann)).mySupportRequests).toEqual([
      {
        id: sent.id,
        status: "RESOLVED",
        adminNote: "Checking with the venue.",
        venue: { name: "The Horseshoe Tavern" },
      },
    ]);
    expect((await ok(QUEUE, {}, admin)).supportRequests).toEqual([]);
    expect((await refused(ANSWER, { id: sent.id, status: "DECLINED" }, admin)).message).toBe(
      "This request is already closed",
    );
  });

  it("won't give a venue back that someone else runs now", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const admin = await newUser("admin", { admin: true });
    const { sendSupportRequest: sent } = await ok(
      SEND,
      { kind: "VENUE_REMOVED", venueId: "v1", message: "Please give it back." },
      ann,
    );
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: bob } });
    expect(
      (await refused(ANSWER, { id: sent.id, status: "RESOLVED", giveVenueBack: true }, admin))
        .message,
    ).toMatch(/Someone else runs The Horseshoe Tavern now/);
    expect((await ok(OWNER, { id: "v1" }, ann)).venue.owner).toEqual({ playerName: "Bob" });

    await ok(ANSWER, { id: sent.id, status: "DECLINED", note: "Bob runs it now." }, admin);
    expect(await latestNotice(ann)).toMatchObject({
      title: "We couldn't help with your request",
      body: "Bob runs it now.",
    });
  });

  it("checks the message, and limits how many can wait at once", async () => {
    const ann = await newUser("ann");
    expect((await refused(SEND, { kind: "GENERAL", message: "hi" }, ann)).message).toBe(
      "Tell us a little about what happened",
    );
    expect(
      (await refused(SEND, { kind: "GENERAL", message: "x".repeat(1001) }, ann)).message,
    ).toMatch(/under 1000/);
    expect(
      (await refused(SEND, { kind: "VENUE_REMOVED", message: "My venue is gone" }, ann)).message,
    ).toBe("Which venue is it about?");
    for (let i = 0; i < SUPPORT_REQUESTS_OPEN_MAX; i++) {
      await ok(SEND, { kind: "GENERAL", message: `Question number ${i}` }, ann);
    }
    expect(
      (await refused(SEND, { kind: "GENERAL", message: "One more question" }, ann)).message,
    ).toMatch(/requests waiting/);
    expect((await refused(SEND, { kind: "GENERAL", message: "Signed out" }, null)).code).toBe(
      "UNAUTHENTICATED",
    );
  });
});

describe("requests and answers in the Inbox", () => {
  const PLAY = `mutation ($venueId: ID!, $input: PlayRequestInput!) {
    requestToPlay(venueId: $venueId, input: $input) { id }
  }`;
  const PLAY_ANSWER = `mutation ($id: ID!, $approve: Boolean!) { respondToPlayRequest(id: $id, approve: $approve) { id status } }`;
  const WAITING = `{ myVenuePlayRequests { id artistName venue { id name } } }`;
  const input = {
    artistName: "The Rest Stops",
    genre: "punk",
    preferredDate: addDays(torontoDay(), 1),
  };

  it("puts a Request to Play in the manager's Inbox, emails them, and tells the band the answer", async () => {
    const owner = await newUser("owner");
    const ann = await newUser("ann");
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
    const before = (await ok(UNREAD, {}, owner)).inboxUnread;
    const { requestToPlay } = await ok(PLAY, { venueId: "v1", input }, ann);
    expect((await ok(WAITING, {}, owner)).myVenuePlayRequests).toEqual([
      {
        id: requestToPlay.id,
        artistName: "The Rest Stops",
        venue: { id: "v1", name: "The Horseshoe Tavern" },
      },
    ]);
    expect((await ok(UNREAD, {}, owner)).inboxUnread).toBe(before + 1);
    expect((await ok(WAITING, {}, ann)).myVenuePlayRequests).toEqual([]);
    await vi.waitFor(() => expect(outbox.some((e) => e.to === "owner@example.com")).toBe(true));

    await ok(PLAY_ANSWER, { id: requestToPlay.id, approve: true }, owner);
    expect((await ok(WAITING, {}, owner)).myVenuePlayRequests).toEqual([]);
    expect(await latestNotice(ann)).toMatchObject({
      kind: "PLAY_REQUEST",
      title: "The Horseshoe Tavern said yes to The Rest Stops",
    });
  });

  it("lets admins answer Requests to Play at venues nobody runs", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("admin", { admin: true });
    await ok(PLAY, { venueId: "v2", input }, ann);
    expect((await ok(WAITING, {}, admin)).myVenuePlayRequests).toHaveLength(1);
  });

  it("tells a claimant when their claim is approved or turned down", async () => {
    const CLAIM = `mutation ($venueId: ID!, $input: VenueClaimInput!) { claimVenue(venueId: $venueId, input: $input) { id } }`;
    const REVIEW = `mutation ($id: ID!, $approve: Boolean!, $note: String) { reviewVenueClaim(id: $id, approve: $approve, note: $note) { id } }`;
    const form = { contactName: "Ann", contactEmail: "ann@venue.example", role: "owner" };
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const admin = await newUser("admin", { admin: true });
    const { claimVenue: annClaim } = await ok(CLAIM, { venueId: "v1", input: form }, ann);
    await ok(CLAIM, { venueId: "v1", input: form }, bob);
    await ok(REVIEW, { id: annClaim.id, approve: true }, admin);
    expect(await latestNotice(ann)).toMatchObject({ title: "You run The Horseshoe Tavern now" });
    expect(await latestNotice(bob)).toMatchObject({
      title: "Your claim for The Horseshoe Tavern wasn't approved",
      link: "/help",
    });

    const { claimVenue: bobClaim } = await ok(CLAIM, { venueId: "v2", input: form }, bob);
    await ok(REVIEW, { id: bobClaim.id, approve: false, note: "We couldn't reach you." }, admin);
    expect(await latestNotice(bob)).toMatchObject({ body: "We couldn't reach you." });
  });

  it("tells a player when their friend request is accepted", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const bobCode = (await db().profile.findUniqueOrThrow({ where: { userId: bob } })).friendCode;
    await ok(
      `mutation ($code: String!) { sendFriendRequest(code: $code) { id } }`,
      { code: bobCode },
      ann,
    );
    const { friendRequests } = await ok(`{ friendRequests { id } }`, {}, bob);
    await ok(
      `mutation ($id: ID!) { respondToFriendRequest(id: $id, accept: true) }`,
      { id: friendRequests[0].id },
      bob,
    );
    expect(await latestNotice(ann)).toMatchObject({
      kind: "FRIEND",
      title: "Bob accepted your friend request",
    });
  });
});
