import { graphql, type ExecutionResult } from "graphql";
import { describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { ticketQrText } from "../src/lib/tickets";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Free tickets, the waitlist and Door mode, through the real schema against a throwaway Postgres.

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

/** A pop-up `host` runs, starting in `hoursFromNow`, for `capacity` people. */
async function popUp(host: string, capacity: number | null, hoursFromNow = 24) {
  const venueId = `popup-${Math.random().toString(36).slice(2, 8)}`;
  await db().venue.create({
    data: {
      id: venueId,
      name: "Back Lot",
      latitude: 43.65,
      longitude: -79.4,
      venueType: "popup",
      source: "USER",
      ownerId: host,
    },
  });
  const startsAt = new Date(Date.now() + hoursFromNow * 3_600_000);
  return db().event.create({
    data: {
      source: "USER",
      status: "ACTIVE",
      venueId,
      approvedVenueId: venueId,
      createdById: host,
      title: "Back Lot Night",
      artistName: "Back Lot Night",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3 * 3_600_000),
      genres: ["indie"],
      capacity,
    },
  });
}

const GO = `mutation ($id: ID!, $going: Boolean!) { setRsvp(eventId: $id, going: $going) { id } }`;
const SHOW = `query ($id: ID!) {
  event(id: $id) { spotsLeft onWaitlist waitlistCount isGoing myTicket { code usedAt } }
}`;
const WAIT = `mutation ($id: ID!, $join: Boolean!) { joinWaitlist(eventId: $id, join: $join) }`;
const GUESTS = `query ($id: ID!) { guestList(eventId: $id) { code name usedAt } }`;
const ADMIT = `mutation ($id: ID!, $admits: [AdmitInput!]!) {
  admitGuests(eventId: $id, admits: $admits) { code name usedAt }
}`;

describe("free tickets", () => {
  it("give each person going a ticket, up to the capacity, then a waitlist", async () => {
    const host = await newUser("Host");
    const [ann, bo, cy] = await Promise.all(["Ann", "Bo", "Cy"].map(newUser));
    const show = await popUp(host, 2);

    await ok(GO, { id: show.id, going: true }, ann);
    const annView = (await ok(SHOW, { id: show.id }, ann)).event;
    expect(annView.myTicket.code).toMatch(/^[a-z0-9]{12}$/);
    expect(annView.spotsLeft).toBe(1);
    await ok(GO, { id: show.id, going: true }, bo);

    // Full: Cy can't go, but can wait.
    expect(await refused(GO, { id: show.id, going: true }, cy)).toMatch(/full/);
    await ok(WAIT, { id: show.id, join: true }, cy);
    expect((await ok(SHOW, { id: show.id }, cy)).event).toMatchObject({
      spotsLeft: 0,
      onWaitlist: true,
      waitlistCount: 1,
      myTicket: null,
    });

    // Ann drops out: Cy gets the spot, a ticket, and a notice.
    await ok(GO, { id: show.id, going: false }, ann);
    const cyView = (await ok(SHOW, { id: show.id }, cy)).event;
    expect(cyView).toMatchObject({ isGoing: true, onWaitlist: false, spotsLeft: 0 });
    expect(cyView.myTicket.code).toBeTruthy();
    const told = await db().notification.findFirstOrThrow({ where: { userId: cy } });
    expect(told.title).toMatch(/A spot opened/);
  });

  it("aren't given for shows at regular venues", async () => {
    const ann = await newUser("Ann");
    const event = await popUp(ann, null);
    await db().venue.update({ where: { id: event.venueId }, data: { venueType: "bar" } });
    await ok(GO, { id: event.id, going: true }, ann);
    const rsvp = await db().rsvp.findFirst({ where: { userId: ann } });
    expect(rsvp?.ticketCode ?? null).toBeNull();
  });
});

describe("Door mode", () => {
  it("gives the host the guest list and lets each ticket in once", async () => {
    const host = await newUser("Host");
    const [ann, bo] = await Promise.all(["Ann", "Bo"].map(newUser));
    const show = await popUp(host, 10, -1);
    // Going before it started (the show is on now).
    for (const [id, ticketCode] of [
      [ann, "aaaabbbbcccc"],
      [bo, "ddddeeeeffff"],
    ] as const) {
      await db().rsvp.create({ data: { userId: id, eventId: show.id, ticketCode } });
    }
    expect(await refused(GUESTS, { id: show.id }, ann)).toBeTruthy();
    const { guestList } = await ok(GUESTS, { id: show.id }, host);
    expect(guestList.map((g: { name: string }) => g.name).sort()).toEqual(["Ann", "Bo"]);

    const annCode = guestList.find((g: { name: string }) => g.name === "Ann").code;
    const at = new Date().toISOString();
    const { admitGuests } = await ok(
      ADMIT,
      { id: show.id, admits: [{ code: ticketQrText(annCode), at }] },
      host,
    );
    expect(admitGuests.find((g: { name: string }) => g.name === "Ann").usedAt).toBeTruthy();
    expect(admitGuests.find((g: { name: string }) => g.name === "Bo").usedAt).toBeNull();
    // It counts as Ann's check-in.
    expect(await db().checkIn.count({ where: { userId: ann, eventId: show.id } })).toBe(1);

    // Sent twice (a door that went offline): nothing changes.
    await ok(ADMIT, { id: show.id, admits: [{ code: annCode, at }] }, host);
    expect(await db().checkIn.count({ where: { userId: ann } })).toBe(1);
    // Someone else can't use the door.
    expect(await refused(ADMIT, { id: show.id, admits: [] }, bo)).toBeTruthy();
  });
});
