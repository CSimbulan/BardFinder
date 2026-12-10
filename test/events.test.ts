import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues, seedSampleEvents } from "../src/server/db/seed";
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
  artistName: "The Rest Stops",
  date: addDays(today(), 1),
  startTime: "21:00",
  doorsTime: "20:00",
  endTime: "01:00",
  genre: "punk",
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
const UPCOMING = `{ upcomingEvents { id } }`;
const MINE = `{ myCreatedEvents { id status } }`;
const GOING = `{ myRsvpEvents { id status } }`;

const ids = (list: { id: string }[]) => list.map((e) => e.id);

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("creating an event", () => {
  it("saves it with Toronto times and shows it everywhere straight away", async () => {
    const ann = await newUser("ann");
    const day = addDays(today(), 1);
    const { createEvent: event } = await ok(CREATE, { input: form() }, ann);

    expect(event).toMatchObject({
      title: "Queen West Punk Night",
      artistName: "The Rest Stops",
      status: "ACTIVE",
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
    expect(ids((await ok(UPCOMING, {}, bob)).upcomingEvents)).toEqual([event.id]);
    const between = await ok(
      `query ($from: String!, $to: String!) { eventsBetween(from: $from, to: $to) { id } }`,
      { from: today(), to: addDays(today(), 30) },
      bob,
    );
    expect(ids(between.eventsBetween)).toEqual([event.id]);
    const artist = await ok(
      `query ($name: String!) { artistEvents(name: $name) { id } }`,
      { name: "the rest stops" },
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
    [{ doorsTime: "22:00" }, "Doors should open before the show starts"],
    [{ title: "   " }, "Give the event a name"],
    [{ artistName: "" }, "Say who's playing"],
    [{ title: "Shit Show" }, "Please keep it friendly"],
    [{ genre: "polka" }, "Pick a genre from the list"],
    [{ price: -5 }, "The price can't be negative"],
    [{ ticketUrl: "javascript:alert(1)" }, "Ticket links start with https://"],
    [{ venueId: "nowhere" }, "Pick a venue from the list"],
  ])("refuses %o", async (changes, message) => {
    const ann = await newUser("ann");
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

  it("allows empty optional fields and free shows", async () => {
    const ann = await newUser("ann");
    const input = form({
      doorsTime: "",
      endTime: null,
      ticketUrl: "",
      description: "  ",
      price: 0,
      date: today(),
    });
    const { createEvent } = await ok(CREATE, { input }, ann);
    expect(createEvent).toMatchObject({
      doorsAt: null,
      endsAt: null,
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
    const { createEvent: event } = await ok(CREATE, { input: form() }, ann);

    expect(await refused(UPDATE, { id: event.id, input: form() }, bob)).toMatchObject({
      code: "NOT_FOUND",
    });
    const { updateEvent } = await ok(
      UPDATE,
      { id: event.id, input: form({ title: "Punk Night 2", venueId: "v2", price: 0 }) },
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
    const { createEvent: event } = await ok(CREATE, { input: form() }, ann);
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
    const { createEvent: event } = await ok(CREATE, { input: form() }, ann);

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
