import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { addDays, dayAsDate, torontoDay } from "../src/lib/toronto-time";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Hosting pop-ups and house shows: show links, the trust ladder, thumbs up/down, reports and the
// Approved Host stamp, through the real schema against a throwaway Postgres.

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
  await db().profile.update({ where: { userId: uid }, data: { characterCreated: true } });
  return uid;
}

const SUBMIT = `mutation ($input: VenueSubmissionInput!) {
  submitVenue(input: $input) { id status showCode venueId }
}`;
const APPROVE = `mutation ($id: ID!) {
  reviewVenueSubmission(id: $id, approve: true) { venueId }
}`;
const SHOW = `query ($id: ID!) {
  event(id: $id) { showCode host { name approved } canRate myRating reportedByMe }
}`;

const tomorrow = () => addDays(torontoDay(), 1);

const houseForm = (changes: Record<string, unknown> = {}) => ({
  venueType: "house_show",
  name: "The Basement Sessions",
  description: "Monthly basement show.",
  address: "Ossington & Dundas",
  latitude: 43.65123,
  longitude: -79.42456,
  eventDate: tomorrow(),
  endDate: addDays(tomorrow(), 1),
  capacity: 40,
  socialLink: "https://instagram.com/p/abc123",
  confirmAccurate: true,
  confirmAdult: true,
  confirmPermission: true,
  startTime: "20:00",
  endTime: "23:30",
  genre: "indie",
  admission: "FREE",
  ageLimit: "ALL_AGES",
  directions: "12 Example Ave, side door",
  confirmHouseRules: true,
  ...changes,
});

/** A past pop-up `host` ran at a spot of theirs, with `people` checked in. */
async function pastShow(host: string, people: string[], daysAgo = 10) {
  const venueId = `spot-${host}-${daysAgo}-${Math.random().toString(36).slice(2, 7)}`;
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
  const startsAt = new Date(Date.now() - daysAgo * 86_400_000);
  const event = await db().event.create({
    data: {
      source: "USER",
      status: "ACTIVE",
      venueId,
      approvedVenueId: venueId,
      createdById: host,
      title: "Back Lot Night",
      artistName: "Back Lot Night",
      startsAt,
      genres: ["indie"],
    },
  });
  for (const userId of people) {
    await db().checkIn.create({
      data: {
        userId,
        venueId,
        eventId: event.id,
        method: "GPS",
        day: dayAsDate(torontoDay(startsAt)),
        points: 10,
      },
    });
  }
  return event;
}

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("show links", () => {
  it("are made when a show is sent, and open its first day once approved", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("boss", { admin: true });
    const { submitVenue: s } = await ok(SUBMIT, { input: houseForm() }, ann);
    expect(s.showCode).toMatch(/^[23456789bcdfghjkmnpqrstvwxyz]{4}$/);
    const { reviewVenueSubmission: r } = await ok(APPROVE, { id: s.id }, admin);
    const days = await db().event.findMany({
      where: { venueId: r.venueId },
      orderBy: { startsAt: "asc" },
    });
    expect(days[0]!.showCode).toBe(s.showCode);
    expect(days[1]!.showCode).toBeNull();
    // Every day reads the same link; the host is named, without the stamp yet.
    const second = await ok(SHOW, { id: days[1]!.id }, ann);
    expect(second.event).toMatchObject({
      showCode: s.showCode,
      host: { approved: false },
    });

    // House shows need the exact address (for people going only).
    expect(await refused(SUBMIT, { input: houseForm({ directions: "" }) }, ann)).toMatch(
      /exact address/,
    );
  });
});

describe("the trust ladder", () => {
  it("lets a host with 3 good shows go live right away, up to 3 coming up", async () => {
    const ann = await newUser("ann");
    const fans = await Promise.all(["f1", "f2", "f3", "f4", "f5"].map((n) => newUser(n)));
    for (const d of [30, 20, 10]) await pastShow(ann, fans, d);
    const record = await ok(`{ myHostRecord { level goodShows people } }`, {}, ann);
    expect(record.myHostRecord).toEqual({ level: "TRUSTED", goodShows: 3, people: 15 });

    const { submitVenue: s } = await ok(SUBMIT, { input: houseForm({ endDate: null }) }, ann);
    expect(s.status).toBe("APPROVED");
    expect(await db().event.count({ where: { venueId: s.venueId, status: "ACTIVE" } })).toBe(1);

    // Two more go live; the fourth coming up waits for an admin.
    await ok(SUBMIT, { input: houseForm({ endDate: null, name: "Two" }) }, ann);
    await ok(SUBMIT, { input: houseForm({ endDate: null, name: "Three" }) }, ann);
    // (Sent on another day, past the 3-a-day limit.)
    await db().venueSubmission.updateMany({
      data: { createdAt: new Date(Date.now() - 2 * 86_400_000) },
    });
    const { submitVenue: fourth } = await ok(
      SUBMIT,
      { input: houseForm({ endDate: null, name: "Four" }) },
      ann,
    );
    expect(fourth.status).toBe("PENDING");
  });

  it("doesn't count shows with fewer than 5 people", async () => {
    const ann = await newUser("ann");
    const fans = await Promise.all(["f1", "f2", "f3", "f4"].map((n) => newUser(n)));
    for (const d of [30, 20, 10]) await pastShow(ann, fans, d);
    const record = await ok(`{ myHostRecord { level goodShows } }`, {}, ann);
    expect(record.myHostRecord).toEqual({ level: "NEW", goodShows: 0 });
  });
});

describe("thumbs up and reports", () => {
  it("lets people who checked in rate the show, once each, in the week after", async () => {
    const ann = await newUser("ann");
    const bo = await newUser("bo");
    const cy = await newUser("cy");
    const show = await pastShow(ann, [bo], 1);
    const RATE = `mutation ($id: ID!, $up: Boolean!) { rateShow(eventId: $id, up: $up) }`;
    expect((await ok(SHOW, { id: show.id }, bo)).event.canRate).toBe(true);
    await ok(RATE, { id: show.id, up: true }, bo);
    await ok(RATE, { id: show.id, up: false }, bo);
    expect((await ok(SHOW, { id: show.id }, bo)).event.myRating).toBe(false);
    expect(await db().showRating.count()).toBe(1);
    expect(await refused(RATE, { id: show.id, up: true }, cy)).toMatch(/Check in/);
    expect(await refused(RATE, { id: show.id, up: true }, ann)).toMatch(/own show/);
    const old = await pastShow(ann, [bo], 9);
    expect(await refused(RATE, { id: old.id, up: true }, bo)).toMatch(/week after/);
  });

  it("sends reports to admins; a serious upheld one takes the stamp away", async () => {
    const ann = await newUser("ann");
    const bo = await newUser("bo");
    const admin = await newUser("boss", { admin: true });
    await db().profile.update({ where: { userId: ann }, data: { approvedHostAt: new Date() } });
    const show = await pastShow(ann, [], 1);
    expect((await ok(SHOW, { id: show.id }, bo)).event.host.approved).toBe(true);

    const REPORT = `mutation ($id: ID!, $reason: String!) { reportShow(eventId: $id, reason: $reason) }`;
    expect(await refused(REPORT, { id: show.id, reason: "NOPE" }, bo)).toMatch(/reason/);
    await ok(REPORT, { id: show.id, reason: "UNSAFE" }, bo);
    expect(await refused(REPORT, { id: show.id, reason: "UNSAFE" }, bo)).toMatch(/already/);
    expect((await ok(SHOW, { id: show.id }, bo)).event.reportedByMe).toBe(true);

    const { pendingShowReports } = await ok(`{ pendingShowReports { id reason } }`, {}, admin);
    expect(pendingShowReports).toEqual([{ id: expect.any(String), reason: "UNSAFE" }]);
    expect(await refused(`{ pendingShowReports { id } }`, {}, bo)).toBeTruthy();
    await ok(
      `mutation ($id: ID!) { reviewShowReport(id: $id, uphold: true, serious: true) }`,
      { id: pendingShowReports[0].id },
      admin,
    );
    expect((await ok(SHOW, { id: show.id }, bo)).event.host.approved).toBe(false);
    const told = await db().notification.findFirstOrThrow({ where: { userId: ann } });
    expect(told.body).toMatch(/stamp was taken away/);
  });

  it("lists hosts ready for the stamp, and gives it", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("boss", { admin: true });
    const fans = await Promise.all(Array.from({ length: 16 }, (_, i) => newUser(`fan${i}`)));
    for (const d of [80, 60, 40, 20, 5]) {
      const show = await pastShow(ann, fans, d);
      await db().showRating.create({ data: { eventId: show.id, userId: fans[0]!, up: true } });
    }
    const READY = `{ hostsReadyForStamp { id } }`;
    expect((await ok(READY, {}, admin)).hostsReadyForStamp).toEqual([{ id: ann }]);
    await ok(`mutation ($id: ID!) { giveHostStamp(userId: $id) }`, { id: ann }, admin);
    expect((await ok(READY, {}, admin)).hostsReadyForStamp).toEqual([]);
    const me = await ok(`{ myHostRecord { level } }`, {}, ann);
    expect(me.myHostRecord.level).toBe("APPROVED");
  });
});

describe("band lists", () => {
  const BANDS = `query ($id: ID!) { event(id: $id) { artistName description bands } }`;
  const SET_BANDS = `mutation ($eventId: ID!, $bands: [String!]!) {
    setShowBands(eventId: $eventId, bands: $bands) { artistName bands }
  }`;

  it("keep every band from the posting, and let the host change them", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const admin = await newUser("boss", { admin: true });
    const lineup = [{ day: tomorrow(), bands: "Band 1, Band 2\nBand 3, Band 4" }];
    const { submitVenue: s } = await ok(SUBMIT, { input: houseForm({ lineup }) }, ann);
    const { reviewVenueSubmission: r } = await ok(APPROVE, { id: s.id }, admin);
    const [first, second] = await db().event.findMany({
      where: { venueId: r.venueId },
      orderBy: { startsAt: "asc" },
    });

    // The first day plays all four; the description stays as the host wrote it.
    expect((await ok(BANDS, { id: first!.id }, ann)).event).toEqual({
      artistName: "Band 1",
      description: "Monthly basement show.",
      bands: ["Band 1", "Band 2", "Band 3", "Band 4"],
    });
    expect((await ok(BANDS, { id: second!.id }, ann)).event.bands).toEqual([]);

    // After the poster's made: a band drops out, another joins, the order changes.
    const { setShowBands } = await ok(
      SET_BANDS,
      { eventId: first!.id, bands: ["Band 3", " Band 5 ", "", "band 3", "Band 1"] },
      ann,
    );
    expect(setShowBands).toEqual({ artistName: "Band 3", bands: ["Band 3", "Band 5", "Band 1"] });

    // Clearing the list puts the show's name back.
    expect((await ok(SET_BANDS, { eventId: first!.id, bands: [] }, ann)).setShowBands).toEqual({
      artistName: "The Basement Sessions",
      bands: [],
    });

    expect(await refused(SET_BANDS, { eventId: first!.id, bands: ["Band 6"] }, bob)).toMatch(
      /not found/i,
    );
    expect(await refused(SET_BANDS, { eventId: first!.id, bands: ["x".repeat(81)] }, ann)).toMatch(
      /80 characters/,
    );
  });
});
