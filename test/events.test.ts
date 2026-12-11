import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues, seedSampleEvents } from "../src/server/db/seed";
import { outbox } from "../src/server/email";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { addDays, torontoDay, torontoTime } from "../src/lib/toronto-time";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Events and RSVPs, run through the real schema against a throwaway Postgres: the lists each page
// reads, and the rules for events players create.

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

/** A signed-in player who has made their character. */
async function newUser(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev", options)).uid;
  await db().profile.update({ where: { userId: uid }, data: { characterCreated: true } });
  return uid;
}

const today = () => torontoDay();

/** A valid form for tomorrow at the Horseshoe (v1). */
const form = (changes: Record<string, unknown> = {}) => ({
  venueId: "v1",
  title: "Queen West Punk Night",
  date: addDays(today(), 1),
  startTime: "21:00",
  doorsTime: "20:00",
  endTime: "01:00",
  genre: "punk",
  admission: "PAID",
  price: 12.5,
  ticketUrl: "https://tickets.example.com/punk-night",
  description: "Three bands, one night.",
  ...changes,
});

const FIELDS = `id title artistName status startsAt doorsAt endsAt genres priceMinCents
  ticketUrl description isMine isGoing goingCount venue { id name }`;
const CREATE = `mutation ($input: EventInput!) { createEvent(input: $input) { ${FIELDS} } }`;
const UPDATE = `mutation ($id: ID!, $input: EventInput!) {
  updateEvent(id: $id, input: $input) { ${FIELDS} }
}`;
const CANCEL = `mutation ($id: ID!) { cancelEvent(id: $id) { id status } }`;
const HIDE = `mutation ($id: ID!) { hideEvent(id: $id) { id status } }`;
const RSVP = `mutation ($id: ID!, $going: Boolean!) {
  setRsvp(eventId: $id, going: $going) { id isGoing goingCount }
}`;
const EVENT = `query ($id: ID!) { event(id: $id) { id status isMine } }`;
const CAN_EDIT = `query ($id: ID!) { event(id: $id) { id canEdit } }`;
const UNPUBLISH = `mutation ($id: ID!) { unpublishEvent(id: $id) { id status } }`;
const PUBLISH = `mutation ($id: ID!) { publishEvent(id: $id) { id status } }`;
const RESTORE = `mutation ($id: ID!) { restoreEvent(id: $id) { id status } }`;

/** Each player's inbox titles, newest first. */
const inboxOf = async (userId: string) =>
  (
    await db().notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { title: true },
    })
  ).map((n) => n.title);
const UPCOMING = `{ upcomingEvents { id } }`;
const MINE = `{ myCreatedEvents { id status } }`;
const GOING = `{ myRsvpEvents { id status } }`;

const ids = (list: { id: string }[]) => list.map((e) => e.id);

const ANSWER = `mutation ($id: ID!, $accept: Boolean!) {
  respondToShowRequest(id: $id, accept: $accept) { id status }
}`;
const REQUESTS = `{ showRequests { id title venue { id } } }`;

/** Creates a show and has its venue say yes, so it's on: what most tests start from. */
async function createShow(input: Record<string, unknown>, userId: string) {
  const { createEvent } = await ok(CREATE, { input }, userId);
  await db().event.update({
    where: { id: createEvent.id },
    data: { status: "ACTIVE", approvedVenueId: createEvent.venue.id },
  });
  return { createEvent: { ...createEvent, status: "ACTIVE" } };
}

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("creating an event", () => {
  it("saves it with Toronto times, and shows it everywhere once the venue says yes", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("admin", { admin: true });
    const day = addDays(today(), 1);
    const { createEvent: event } = await ok(CREATE, { input: form() }, ann);

    expect(event).toMatchObject({
      title: "Queen West Punk Night",
      // No artist is typed: it's the title until a band is on the lineup.
      artistName: "Queen West Punk Night",
      status: "PENDING",
      startsAt: torontoTime(day, "21:00").toISOString(),
      doorsAt: torontoTime(day, "20:00").toISOString(),
      // 1 AM is after midnight: the next day.
      endsAt: torontoTime(addDays(day, 1), "01:00").toISOString(),
      genres: ["punk"],
      priceMinCents: 1250,
      isMine: true,
      isGoing: false,
      goingCount: 0,
      venue: { id: "v1", name: "The Horseshoe Tavern" },
    });

    const bob = await newUser("bob");
    // Nobody runs the Horseshoe, so it waits for an admin, out of every list.
    expect(ids((await ok(UPCOMING, {}, bob)).upcomingEvents)).toEqual([]);
    expect((await ok(EVENT, { id: event.id }, bob)).event).toBeNull();
    expect(ids((await ok(REQUESTS, {}, admin)).showRequests)).toEqual([event.id]);
    expect((await ok(ANSWER, { id: event.id, accept: true }, admin)).respondToShowRequest).toEqual({
      id: event.id,
      status: "ACTIVE",
    });
    expect(await inboxOf(ann)).toEqual(["The Horseshoe Tavern said yes to Queen West Punk Night"]);

    expect(ids((await ok(UPCOMING, {}, bob)).upcomingEvents)).toEqual([event.id]);
    const between = await ok(
      `query ($from: String!, $to: String!) { eventsBetween(from: $from, to: $to) { id } }`,
      { from: today(), to: addDays(today(), 30) },
      bob,
    );
    expect(ids(between.eventsBetween)).toEqual([event.id]);
    const artist = await ok(
      `query ($name: String!) { artistEvents(name: $name) { id } }`,
      { name: "queen west punk night" },
      bob,
    );
    expect(ids(artist.artistEvents)).toEqual([event.id]);
    const venue = await ok(`{ venue(id: "v1") { upcomingEvents { id } } }`, {}, bob);
    expect(ids(venue.venue.upcomingEvents)).toEqual([event.id]);
    expect((await ok(EVENT, { id: event.id }, bob)).event).toEqual({
      id: event.id,
      status: "ACTIVE",
      isMine: false,
    });
    expect((await ok(MINE, {}, ann)).myCreatedEvents).toEqual([{ id: event.id, status: "ACTIVE" }]);
    expect((await ok(MINE, {}, bob)).myCreatedEvents).toEqual([]);
  });

  it("needs a confirmed email", async () => {
    const ann = await newUser("ann");
    await db().user.update({ where: { id: ann }, data: { emailVerifiedAt: null } });
    expect(await refused(CREATE, { input: form() }, ann)).toEqual({
      message: "Confirm your email to create events",
      code: "BAD_USER_INPUT",
    });
    expect(await refused(CREATE, { input: form() }, null)).toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it.each([
    [{ date: addDays(torontoDay(), -1) }, "Pick today or a later date"],
    [{ date: addDays(torontoDay(), 400) }, "Pick a date within a year"],
    [{ date: "2026-02-30" }, "Pick a date"],
    [{ startTime: "9pm" }, "Pick a start time"],
    [{ endTime: "" }, "Pick an end time"],
    [{ endTime: null }, "Pick an end time"],
    [{ doorsTime: "22:00" }, "Doors should open before the show starts"],
    [{ title: "   " }, "Give the event a name"],
    [{ genre: "polka" }, "Pick a genre from the list"],
    [{ price: -5 }, "The price can't be negative"],
    [{ price: 0 }, "Enter the ticket price, or make the show free"],
    [{ ticketUrl: "" }, "Paid shows need a ticket link"],
    [{ ticketUrl: "javascript:alert(1)" }, "Ticket links start with https://"],
    [{ venueId: "nowhere" }, "Pick a venue from the list"],
  ])("refuses %o", async (changes, message) => {
    const ann = await newUser("ann");
    const result = await run(CREATE, { input: form(changes) }, ann);
    // A missing end time is caught by GraphQL itself (it's required).
    if ("endTime" in changes && changes.endTime === null) {
      expect(result.errors?.[0]?.message).toMatch(/endTime/);
      return;
    }
    expect(await refused(CREATE, { input: form(changes) }, ann)).toEqual({
      message,
      code: "BAD_USER_INPUT",
    });
  });

  it("refuses hidden venues", async () => {
    const ann = await newUser("ann");
    await db().venue.update({ where: { id: "v2" }, data: { hidden: true } });
    expect((await refused(CREATE, { input: form({ venueId: "v2" }) }, ann)).message).toBe(
      "Pick a venue from the list",
    );
  });

  it("allows empty optional fields, and makes free shows $0", async () => {
    const ann = await newUser("ann");
    const input = form({
      doorsTime: "",
      ticketUrl: "",
      description: "  ",
      admission: "FREE",
      price: 35,
      date: today(),
    });
    const { createEvent } = await ok(CREATE, { input }, ann);
    expect(createEvent).toMatchObject({
      doorsAt: null,
      ticketUrl: null,
      description: null,
      priceMinCents: 0,
    });
  });

  it("allows 5 a day, even when 6 are sent at once", async () => {
    const ann = await newUser("ann");
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        run(CREATE, { input: form({ title: `Night ${i}` }) }, ann),
      ),
    );
    const failures = results.filter((r) => r.errors);
    expect(results.length - failures.length).toBe(5);
    expect(failures.map((r) => r.errors![0]!.message)).toEqual([
      "You can create 5 events a day. Try again tomorrow.",
    ]);
    // Cancelling doesn't give one back.
    const [first] = (await ok(MINE, {}, ann)).myCreatedEvents;
    await ok(CANCEL, { id: first.id }, ann);
    expect((await refused(CREATE, { input: form() }, ann)).message).toMatch(/5 events a day/);
  });
});

describe("editing and cancelling", () => {
  it("lets only the creator edit, until the show is cancelled", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const { createEvent: event } = await createShow(form(), ann);

    expect(await refused(UPDATE, { id: event.id, input: form() }, bob)).toMatchObject({
      code: "NOT_FOUND",
    });
    const { updateEvent } = await ok(
      UPDATE,
      {
        id: event.id,
        input: form({ title: "Punk Night 2", venueId: "v2", admission: "FREE", price: 0 }),
      },
      ann,
    );
    expect(updateEvent).toMatchObject({
      title: "Punk Night 2",
      priceMinCents: 0,
      venue: { id: "v2" },
    });
    expect(
      (await refused(UPDATE, { id: event.id, input: form({ genre: "nope" }) }, ann)).message,
    ).toBe("Pick a genre from the list");

    expect(await refused(CANCEL, { id: event.id }, bob)).toMatchObject({ code: "NOT_FOUND" });
    expect((await ok(CANCEL, { id: event.id }, ann)).cancelEvent.status).toBe("CANCELLED");
    expect((await refused(UPDATE, { id: event.id, input: form() }, ann)).message).toBe(
      "This show was cancelled",
    );
    expect((await refused(CANCEL, { id: event.id }, ann)).message).toBe("This show was cancelled");
  });

  it("keeps a cancelled show for people going, but takes it out of the lists", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const { createEvent: event } = await createShow(form(), ann);
    await ok(RSVP, { id: event.id, going: true }, bob);
    await ok(CANCEL, { id: event.id }, ann);

    expect((await ok(UPCOMING, {}, bob)).upcomingEvents).toEqual([]);
    expect((await ok(GOING, {}, bob)).myRsvpEvents).toEqual([
      { id: event.id, status: "CANCELLED" },
    ]);
    expect((await ok(EVENT, { id: event.id }, bob)).event.status).toBe("CANCELLED");
    // Nobody can say they're going any more, but Bob can take his RSVP back.
    expect(await refused(RSVP, { id: event.id, going: true }, bob)).toMatchObject({
      code: "NOT_FOUND",
    });
    expect((await ok(RSVP, { id: event.id, going: false }, bob)).setRsvp.isGoing).toBe(false);
  });

  it("lets admins hide a show from everyone but its creator", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const admin = await newUser("admin", { admin: true });
    const { createEvent: event } = await createShow(form(), ann);

    expect(await refused(HIDE, { id: event.id }, bob)).toMatchObject({ code: "FORBIDDEN" });
    expect((await ok(HIDE, { id: event.id }, admin)).hideEvent.status).toBe("HIDDEN");

    expect((await ok(EVENT, { id: event.id }, bob)).event).toBeNull();
    expect((await ok(UPCOMING, {}, bob)).upcomingEvents).toEqual([]);
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("HIDDEN");
    expect((await ok(MINE, {}, ann)).myCreatedEvents).toEqual([{ id: event.id, status: "HIDDEN" }]);
    expect((await refused(UPDATE, { id: event.id, input: form() }, ann)).message).toBe(
      "An admin took this show down",
    );
  });

  it("lets admins put a hidden show back", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("admin", { admin: true });
    const { createEvent: event } = await createShow(form(), ann);
    await ok(HIDE, { id: event.id }, admin);

    const HIDDEN_LIST = `{ adminHiddenEvents { id } }`;
    expect(ids((await ok(HIDDEN_LIST, {}, admin)).adminHiddenEvents)).toEqual([event.id]);
    expect(await refused(HIDDEN_LIST, {}, ann)).toMatchObject({ code: "FORBIDDEN" });
    expect(await refused(RESTORE, { id: event.id }, ann)).toMatchObject({ code: "FORBIDDEN" });

    expect((await ok(RESTORE, { id: event.id }, admin)).restoreEvent.status).toBe("ACTIVE");
    expect(ids((await ok(UPCOMING, {}, ann)).upcomingEvents)).toEqual([event.id]);
    expect((await ok(HIDDEN_LIST, {}, admin)).adminHiddenEvents).toEqual([]);
    expect((await refused(RESTORE, { id: event.id }, admin)).message).toBe(
      "This show isn't hidden",
    );
  });

  it("lets whoever runs the venue, and admins, edit a show too", async () => {
    const ann = await newUser("ann");
    const owner = await newUser("owner");
    const bob = await newUser("bob");
    const admin = await newUser("admin", { admin: true });
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
    const { createEvent: event } = await createShow(form(), ann);

    const canEdit = async (who: string) =>
      (await ok(CAN_EDIT, { id: event.id }, who)).event.canEdit;
    expect(await canEdit(ann)).toBe(true);
    expect(await canEdit(owner)).toBe(true);
    expect(await canEdit(admin)).toBe(true);
    expect(await canEdit(bob)).toBe(false);

    const renamed = await ok(
      UPDATE,
      { id: event.id, input: form({ title: "By the Owner" }) },
      owner,
    );
    expect(renamed.updateEvent.title).toBe("By the Owner");
    await ok(UPDATE, { id: event.id, input: form({ title: "By an Admin" }) }, admin);
    expect(await refused(UPDATE, { id: event.id, input: form() }, bob)).toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("tells people going and the bands when the time changes, and keeps sets that still fit", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const band = await newUser("band");
    const { createEvent: event } = await createShow(form(), ann);
    await ok(RSVP, { id: event.id, going: true }, bob);
    const artist = await db().artistProfile.create({
      data: { userId: band, name: "The Rest Stops", genre: "punk" },
    });
    const day = addDays(today(), 1);
    const early = await db().lineupSlot.create({
      data: {
        eventId: event.id,
        artistId: artist.id,
        status: "CONFIRMED",
        setStartsAt: torontoTime(day, "21:00"),
        setMinutes: 45,
      },
    });
    const otherBand = await newUser("other");
    const other = await db().artistProfile.create({
      data: { userId: otherBand, name: "Late Ones", genre: "punk" },
    });
    const late = await db().lineupSlot.create({
      data: {
        eventId: event.id,
        artistId: other.id,
        status: "CONFIRMED",
        setStartsAt: torontoTime(addDays(day, 1), "00:15"),
        setMinutes: 30,
      },
    });

    // Only the title changes: nobody is told.
    await ok(UPDATE, { id: event.id, input: form({ title: "New Name" }) }, ann);
    expect(await inboxOf(bob)).toEqual([]);

    // It now ends at 11 pm: the late set no longer fits and is cleared; the 9 pm one stays.
    await ok(UPDATE, { id: event.id, input: form({ title: "New Name", endTime: "23:00" }) }, ann);
    expect(await inboxOf(bob)).toEqual(["New Name has changed"]);
    expect(await inboxOf(band)).toEqual(["New Name has changed"]);
    expect(await inboxOf(otherBand)).toEqual(["New Name has changed"]);
    expect(await inboxOf(ann)).toEqual([]);
    const sets = await db().lineupSlot.findMany({ where: { eventId: event.id } });
    expect(sets.find((s) => s.id === early.id)?.setStartsAt).not.toBeNull();
    expect(sets.find((s) => s.id === late.id)?.setStartsAt).toBeNull();

    // Cancelling tells everyone going and every confirmed band, in their Inbox and by email.
    outbox.length = 0;
    await ok(CANCEL, { id: event.id }, ann);
    expect((await inboxOf(bob))[0]).toBe("New Name is cancelled");
    expect((await inboxOf(band))[0]).toBe("New Name is cancelled");
    expect((await inboxOf(otherBand))[0]).toBe("New Name is cancelled");
    expect((await inboxOf(ann))[0]).toBeUndefined();
    await vi.waitFor(() =>
      expect(outbox.map((e) => e.to).sort()).toEqual(
        ["band@example.com", "bob@example.com", "other@example.com"].sort(),
      ),
    );
    expect(outbox.every((e) => e.subject === "New Name is cancelled")).toBe(true);
  });

  it("unpublishes a show to change it, with people going seeing it on hold", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const cat = await newUser("cat");
    const { createEvent: event } = await createShow(form(), ann);
    await ok(RSVP, { id: event.id, going: true }, bob);

    expect(await refused(UNPUBLISH, { id: event.id }, cat)).toMatchObject({ code: "NOT_FOUND" });
    expect((await ok(UNPUBLISH, { id: event.id }, ann)).unpublishEvent.status).toBe("DRAFT");
    expect(await inboxOf(bob)).toEqual(["Queen West Punk Night is on hold"]);

    // Off the lists, and only people going (and Ann) can open it.
    expect((await ok(UPCOMING, {}, cat)).upcomingEvents).toEqual([]);
    expect((await ok(EVENT, { id: event.id }, cat)).event).toBeNull();
    expect((await ok(EVENT, { id: event.id }, bob)).event.status).toBe("DRAFT");
    expect((await ok(GOING, {}, bob)).myRsvpEvents).toEqual([{ id: event.id, status: "DRAFT" }]);
    expect(await refused(RSVP, { id: event.id, going: true }, cat)).toMatchObject({
      code: "NOT_FOUND",
    });

    // Still editable, without telling anyone while it's unpublished.
    await ok(UPDATE, { id: event.id, input: form({ startTime: "21:30" }) }, ann);
    expect(await inboxOf(bob)).toHaveLength(1);
    expect((await refused(UNPUBLISH, { id: event.id }, ann)).message).toBe(
      "This show is already unpublished",
    );

    expect((await ok(PUBLISH, { id: event.id }, ann)).publishEvent.status).toBe("ACTIVE");
    expect((await inboxOf(bob))[0]).toBe("Queen West Punk Night is back on");
    expect(ids((await ok(UPCOMING, {}, cat)).upcomingEvents)).toEqual([event.id]);
    expect((await refused(PUBLISH, { id: event.id }, ann)).message).toBe(
      "This show is already published",
    );
  });
});

describe("venues saying yes", () => {
  const UNREAD = `{ inboxUnread }`;

  it("asks whoever runs the venue; a no can go elsewhere and ask again", async () => {
    const ann = await newUser("ann");
    const owner = await newUser("owner");
    const admin = await newUser("admin", { admin: true });
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
    const { createEvent: event } = await ok(CREATE, { input: form() }, ann);
    expect(event.status).toBe("PENDING");

    // The owner answers it, not the admins (they only answer for venues nobody runs).
    expect(ids((await ok(REQUESTS, {}, owner)).showRequests)).toEqual([event.id]);
    expect((await ok(UNREAD, {}, owner)).inboxUnread).toBe(1);
    expect((await ok(REQUESTS, {}, admin)).showRequests).toEqual([]);
    expect((await ok(`{ event(id: "${event.id}") { canDecide } }`, {}, owner)).event).toEqual({
      canDecide: true,
    });
    expect(await refused(ANSWER, { id: event.id, accept: true }, ann)).toMatchObject({
      code: "NOT_FOUND",
    });

    await ok(ANSWER, { id: event.id, accept: false }, owner);
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("DECLINED");
    expect(await inboxOf(ann)).toEqual(["The Horseshoe Tavern said no to Queen West Punk Night"]);
    expect((await ok(REQUESTS, {}, owner)).showRequests).toEqual([]);
    expect(await refused(ANSWER, { id: event.id, accept: true }, owner)).toMatchObject({
      message: "This show isn't waiting for an answer",
    });

    // Another venue (nobody runs the Rex, v2): the admins get asked.
    const moved = await ok(UPDATE, { id: event.id, input: form({ venueId: "v2" }) }, ann);
    expect(moved.updateEvent.venue.id).toBe("v2");
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("PENDING");
    expect(ids((await ok(REQUESTS, {}, admin)).showRequests)).toEqual([event.id]);
    await ok(ANSWER, { id: event.id, accept: true }, admin);
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("ACTIVE");
  });

  it("goes straight on for whoever runs the venue, and for admins", async () => {
    const owner = await newUser("owner");
    const admin = await newUser("admin", { admin: true });
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
    const mine = await ok(CREATE, { input: form() }, owner);
    expect(mine.createEvent.status).toBe("ACTIVE");
    const theirs = await ok(CREATE, { input: form({ venueId: "v2" }) }, admin);
    expect(theirs.createEvent.status).toBe("ACTIVE");
  });

  it("asks the new venue when an approved show moves, and when a draft comes back", async () => {
    const ann = await newUser("ann");
    const owner = await newUser("owner");
    await db().venue.update({ where: { id: "v2" }, data: { ownerId: owner } });
    const { createEvent: event } = await createShow(form(), ann);

    // Changing the time at the same venue doesn't ask again.
    await ok(UPDATE, { id: event.id, input: form({ startTime: "21:30" }) }, ann);
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("ACTIVE");

    // Unpublished, moved to v2, then published: it waits for v2's owner.
    await ok(UNPUBLISH, { id: event.id }, ann);
    await ok(UPDATE, { id: event.id, input: form({ venueId: "v2" }) }, ann);
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("DRAFT");
    expect((await ok(PUBLISH, { id: event.id }, ann)).publishEvent.status).toBe("PENDING");
    expect(ids((await ok(REQUESTS, {}, owner)).showRequests)).toEqual([event.id]);
    await ok(ANSWER, { id: event.id, accept: true }, owner);

    // Back to v1: only the venue it was last approved at counts, so v1 is asked again.
    await ok(UPDATE, { id: event.id, input: form({ venueId: "v1" }) }, ann);
    expect((await ok(EVENT, { id: event.id }, ann)).event.status).toBe("PENDING");
  });
});

describe("RSVPs", () => {
  beforeEach(async () => {
    await seedSampleEvents(db(), today());
  });

  it("counts who's going, and each player sees their own answer", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const e1 = await db().event.findUniqueOrThrow({ where: { id: "e1" } });

    expect((await ok(RSVP, { id: e1.id, going: true }, ann)).setRsvp).toEqual({
      id: e1.id,
      isGoing: true,
      goingCount: 1,
    });
    // Saying it twice changes nothing.
    expect((await ok(RSVP, { id: e1.id, going: true }, ann)).setRsvp.goingCount).toBe(1);
    expect((await ok(RSVP, { id: e1.id, going: true }, bob)).setRsvp.goingCount).toBe(2);

    const seen = await ok(`{ eventsToday { id isGoing goingCount } }`, {}, ann);
    expect(seen.eventsToday.find((e: { id: string }) => e.id === e1.id)).toEqual({
      id: e1.id,
      isGoing: true,
      goingCount: 2,
    });
    expect(ids((await ok(GOING, {}, ann)).myRsvpEvents)).toEqual([e1.id]);

    expect((await ok(RSVP, { id: e1.id, going: false }, ann)).setRsvp).toEqual({
      id: e1.id,
      isGoing: false,
      goingCount: 1,
    });
    expect((await ok(GOING, {}, ann)).myRsvpEvents).toEqual([]);
  });

  it("refuses shows that already happened, and needs sign-in", async () => {
    const ann = await newUser("ann");
    const past = await db().event.findFirstOrThrow({
      where: { startsAt: { lt: torontoTime(today(), "00:00") } },
    });
    expect((await refused(RSVP, { id: past.id, going: true }, ann)).message).toBe(
      "This show has already happened",
    );
    expect(await refused(RSVP, { id: "e1", going: true }, null)).toMatchObject({
      code: "UNAUTHENTICATED",
    });
    expect(await refused(GOING, {}, null)).toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("lists past shows for the artist page, but not for Discover", async () => {
    const bob = await newUser("bob");
    const past = await db().event.findFirstOrThrow({
      where: { startsAt: { lt: torontoTime(today(), "00:00") } },
    });
    expect(ids((await ok(UPCOMING, {}, bob)).upcomingEvents)).not.toContain(past.id);
    const artist = await ok(
      `query ($name: String!) { artistEvents(name: $name) { id } }`,
      { name: past.artistName },
      bob,
    );
    expect(ids(artist.artistEvents)).toContain(past.id);
  });
});

describe("Calendar range", () => {
  it("refuses more than 42 days", async () => {
    const bob = await newUser("bob");
    const q = `query ($from: String!, $to: String!) { eventsBetween(from: $from, to: $to) { id } }`;
    expect((await refused(q, { from: "2026-01-01", to: "2026-03-01" }, bob)).message).toMatch(
      /at most 42 days/,
    );
  });
});
