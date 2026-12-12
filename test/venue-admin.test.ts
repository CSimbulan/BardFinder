import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { outbox } from "../src/server/email";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { addDays, torontoDay } from "../src/lib/toronto-time";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Add Venue submissions, venue claims, Request to Play, open slots and the admin tools, run
// through the real schema against a throwaway Postgres.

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

/** A signed-in player who has made their character. */
async function newUser(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev", options)).uid;
  await db().profile.update({ where: { userId: uid }, data: { characterCreated: true } });
  return uid;
}

const SUBMIT = `mutation ($input: VenueSubmissionInput!) {
  submitVenue(input: $input) { id status name venueType latitude longitude eventDate socialLink confirmedAdult }
}`;
const REVIEW_SUBMISSION = `mutation ($id: ID!, $approve: Boolean!, $makeManager: Boolean, $note: String) {
  reviewVenueSubmission(id: $id, approve: $approve, makeManager: $makeManager, note: $note) { id status venueId reviewNote }
}`;
const CLAIM = `mutation ($venueId: ID!, $input: VenueClaimInput!) {
  claimVenue(venueId: $venueId, input: $input) { id status role }
}`;
const REVIEW_CLAIM = `mutation ($id: ID!, $approve: Boolean!) {
  reviewVenueClaim(id: $id, approve: $approve) { id status reviewNote }
}`;
const REQUEST = `mutation ($venueId: ID!, $input: PlayRequestInput!) {
  requestToPlay(venueId: $venueId, input: $input) { id status artistName instagram preferredDate }
}`;
const RESPOND = `mutation ($id: ID!, $approve: Boolean!) {
  respondToPlayRequest(id: $id, approve: $approve) { id status }
}`;
const POST_SLOT = `mutation ($venueId: ID!, $input: OpenSlotInput!) {
  postOpenSlot(venueId: $venueId, input: $input) { id title date status }
}`;
const APPLY = `mutation ($slotId: ID!, $input: SlotApplicationInput!) {
  applyToSlot(slotId: $slotId, input: $input) { id appliedByMe }
}`;
const VENUE = `query ($id: ID!) {
  venue(id: $id) {
    id name hidden hasManager managedByMe canManage hours
    myClaim { status } myPlayRequest { status }
    openSlots { id title appliedByMe }
  }
}`;
const DASHBOARD = `query ($id: ID!) {
  venue(id: $id) {
    playRequests { artistName status playerName }
    managedSlots { title status applications { artistName playerName message } }
  }
}`;

const tomorrow = () => addDays(torontoDay(), 1);

/** Waits for the background emails with this subject; who they went to. */
async function emailedAbout(subject: string, to: string[]) {
  await vi.waitFor(() =>
    expect(
      outbox
        .filter((e) => e.subject === subject)
        .map((e) => e.to)
        .sort(),
    ).toEqual(to),
  );
}

/** A bar on Queen West, pinned. */
const barForm = (changes: Record<string, unknown> = {}) => ({
  venueType: "bar",
  name: "The Rusty Anchor",
  description: "Folk on Thursdays, rock on weekends.",
  address: "123 Queen St W, Toronto",
  latitude: 43.6505,
  longitude: -79.3854,
  instagram: "instagram.com/rustyanchor",
  confirmAccurate: true,
  confirmAdult: false,
  confirmPermission: false,
  ...changes,
});

const houseForm = (changes: Record<string, unknown> = {}) =>
  barForm({
    venueType: "house_show",
    name: "The Basement Sessions",
    address: "Ossington & Dundas",
    latitude: 43.65123,
    longitude: -79.42456,
    eventDate: tomorrow(),
    capacity: 40,
    socialLink: "https://instagram.com/p/abc123",
    confirmAdult: true,
    confirmPermission: true,
    ...changes,
  });

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("Add Venue", () => {
  it("waits for an admin, then becomes a venue on the map (with the submitter as manager if chosen)", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("boss", { admin: true });
    const { submitVenue: s } = await ok(SUBMIT, { input: barForm() }, ann);
    expect(s).toMatchObject({ status: "PENDING", socialLink: null, confirmedAdult: false });

    // Not on the map yet, and only admins see the queue.
    expect(await db().venue.count({ where: { name: "The Rusty Anchor" } })).toBe(0);
    expect((await refused(`{ pendingVenueSubmissions { id } }`, {}, ann)).code).toBe("FORBIDDEN");
    const queue = await ok(`{ pendingVenueSubmissions { id submitterName } }`, {}, admin);
    expect(queue.pendingVenueSubmissions).toEqual([
      { id: s.id, submitterName: expect.any(String) },
    ]);

    const { reviewVenueSubmission: r } = await ok(
      REVIEW_SUBMISSION,
      { id: s.id, approve: true, makeManager: true },
      admin,
    );
    expect(r).toMatchObject({ status: "APPROVED", venueId: `user-${s.id}` });
    const { venue } = await ok(VENUE, { id: r.venueId }, ann);
    expect(venue).toMatchObject({ name: "The Rusty Anchor", managedByMe: true, canManage: true });
    const saved = await db().venue.findUniqueOrThrow({ where: { id: r.venueId } });
    expect(saved).toMatchObject({ source: "USER", instagram: "@rustyanchor", latitude: 43.6505 });

    // Reviewed once only.
    expect((await refused(REVIEW_SUBMISSION, { id: s.id, approve: false }, admin)).message).toMatch(
      /already reviewed/,
    );
  });

  it("puts house shows on the map at the neighbourhood, and tells the submitter why one was rejected", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("boss", { admin: true });
    const { submitVenue: house } = await ok(SUBMIT, { input: houseForm() }, ann);
    const { reviewVenueSubmission: r } = await ok(
      REVIEW_SUBMISSION,
      { id: house.id, approve: true },
      admin,
    );
    const venue = await db().venue.findUniqueOrThrow({ where: { id: r.venueId } });
    expect([venue.latitude, venue.longitude, venue.ownerId]).toEqual([43.65, -79.42, null]);

    const { submitVenue: bar } = await ok(SUBMIT, { input: barForm({ name: "Fake Bar" }) }, ann);
    await ok(REVIEW_SUBMISSION, { id: bar.id, approve: false, note: "Couldn't find it" }, admin);
    const mine = await ok(`{ mySubmissions { name status reviewNote } }`, {}, ann);
    expect(mine.mySubmissions).toEqual([
      { name: "Fake Bar", status: "REJECTED", reviewNote: "Couldn't find it" },
      { name: "The Basement Sessions", status: "APPROVED", reviewNote: null },
    ]);
  });

  it("checks the form, the extra steps for house shows and pop-ups, Toronto, and the daily limit", async () => {
    const ann = await newUser("ann");
    const problem = async (input: Record<string, unknown>) =>
      (await refused(SUBMIT, { input }, ann)).message;
    expect(await problem(barForm({ latitude: null }))).toBe("Pin the location on the map");
    expect(await problem(barForm({ latitude: 45.42, longitude: -75.69 }))).toMatch(
      /only covers Toronto/,
    );
    expect(await problem(barForm({ confirmAccurate: false }))).toMatch(/accurate/);
    expect(await problem(houseForm({ socialLink: "" }))).toMatch(/social media/);
    expect(await problem(houseForm({ confirmAdult: false }))).toMatch(/Confirm each/);
    expect(await problem(houseForm({ eventDate: "" }))).toBe("Pick the event date");
    expect(await problem(barForm({ venueType: "castle" }))).toMatch(/kind of space/);

    for (let i = 0; i < 3; i++) await ok(SUBMIT, { input: barForm({ name: `Bar ${i}` }) }, ann);
    expect(await problem(barForm())).toMatch(/3 times a day/);

    await db().user.update({ where: { id: ann }, data: { emailVerifiedAt: null } });
    expect(await problem(barForm())).toMatch(/Confirm your email/);
  });
});

describe("claiming a venue", () => {
  const claimForm = {
    contactName: "Ann Owner",
    contactEmail: "Ann@Horseshoe.example",
    role: "owner",
  };

  it("makes the approved claimant the manager and turns down the other claims", async () => {
    const ann = await newUser("ann");
    const bob = await newUser("bob");
    const admin = await newUser("boss", { admin: true });
    const { claimVenue: annClaim } = await ok(CLAIM, { venueId: "v1", input: claimForm }, ann);
    const { claimVenue: bobClaim } = await ok(
      CLAIM,
      { venueId: "v1", input: { ...claimForm, contactName: "Bob" } },
      bob,
    );
    expect((await refused(CLAIM, { venueId: "v1", input: claimForm }, ann)).message).toMatch(
      /pending claim/,
    );
    // Each claim is a notice in the admins' Inbox.
    const adminNotices = await db().notification.findMany({ where: { userId: admin } });
    expect(adminNotices.map((n) => [n.title, n.link])).toEqual([
      ["Someone wants to run The Horseshoe Tavern", "/admin"],
      ["Someone wants to run The Horseshoe Tavern", "/admin"],
    ]);
    const queue = await ok(`{ pendingVenueClaims { contactEmail venue { id } } }`, {}, admin);
    expect(queue.pendingVenueClaims[0]).toEqual({
      contactEmail: "ann@horseshoe.example",
      venue: { id: "v1" },
    });

    await ok(REVIEW_CLAIM, { id: annClaim.id, approve: true }, admin);
    expect((await ok(VENUE, { id: "v1" }, ann)).venue).toMatchObject({
      hasManager: true,
      managedByMe: true,
      myClaim: { status: "APPROVED" },
    });
    const bobs = await db().venueClaim.findUniqueOrThrow({ where: { id: bobClaim.id } });
    expect([bobs.status, bobs.reviewNote]).toEqual(["REJECTED", "Another claim was approved"]);
    expect((await refused(CLAIM, { venueId: "v1", input: claimForm }, bob)).message).toMatch(
      /already has a manager/,
    );
  });

  it("only admins review claims or ask players to manage, and the player has to accept", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("boss", { admin: true });
    const { claimVenue: claim } = await ok(CLAIM, { venueId: "v2", input: claimForm }, ann);
    expect((await refused(REVIEW_CLAIM, { id: claim.id, approve: true }, ann)).code).toBe(
      "FORBIDDEN",
    );
    const INVITE = `mutation ($venueId: ID!, $who: String!) { inviteVenueManager(venueId: $venueId, who: $who) { id hasManager } }`;
    const ANSWER = `mutation ($id: ID!, $accept: Boolean!) { respondToVenueManagerInvite(id: $id, accept: $accept) { id } }`;
    const REMOVE = `mutation ($venueId: ID!) { removeVenueManager(venueId: $venueId) { id hasManager } }`;
    expect((await refused(INVITE, { venueId: "v3", who: "ann@example.com" }, ann)).code).toBe(
      "FORBIDDEN",
    );
    expect(
      (await refused(INVITE, { venueId: "v3", who: "nobody@example.com" }, admin)).message,
    ).toBe("No account has that username or email");
    // By account email (any case) or by username: nothing changes until they accept.
    const { inviteVenueManager: asked } = await ok(
      INVITE,
      { venueId: "v3", who: "ANN@example.com" },
      admin,
    );
    expect(asked.hasManager).toBe(false);
    const invite = await db().venueManagerInvite.findFirstOrThrow({ where: { venueId: "v3" } });
    expect(invite.userId).toBe(ann);
    await ok(ANSWER, { id: invite.id, accept: true }, ann);
    expect((await ok(VENUE, { id: "v3" }, ann)).venue.managedByMe).toBe(true);
    await ok(REMOVE, { venueId: "v3" }, admin);
    expect((await ok(VENUE, { id: "v3" }, ann)).venue.hasManager).toBe(false);
  });
});

describe("Request to Play and open slots", () => {
  let owner: string;
  let ann: string;
  beforeEach(async () => {
    owner = await newUser("owner");
    ann = await newUser("ann");
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
  });

  it("sends a request the manager answers, one waiting request per venue", async () => {
    const input = {
      artistName: "The Rest Stops",
      genre: "punk",
      instagram: "@reststops",
      message: "We bring a crowd.",
      preferredDate: tomorrow(),
    };
    const { requestToPlay: req } = await ok(REQUEST, { venueId: "v1", input }, ann);
    expect(req).toMatchObject({ status: "PENDING", preferredDate: tomorrow() });
    expect((await refused(REQUEST, { venueId: "v1", input }, ann)).message).toMatch(/waiting here/);
    expect((await refused(REQUEST, { venueId: "v1", input }, owner)).message).toBe(
      "You manage this venue",
    );

    // Only the manager sees and answers them; others get "not found".
    expect((await refused(DASHBOARD, { id: "v1" }, ann)).code).toBe("FORBIDDEN");
    expect((await refused(RESPOND, { id: req.id, approve: true }, ann)).code).toBe("NOT_FOUND");
    const { venue } = await ok(DASHBOARD, { id: "v1" }, owner);
    expect(venue.playRequests).toEqual([
      { artistName: "The Rest Stops", status: "PENDING", playerName: expect.any(String) },
    ]);
    await ok(RESPOND, { id: req.id, approve: true }, owner);
    expect((await ok(VENUE, { id: "v1" }, ann)).venue.myPlayRequest.status).toBe("APPROVED");
    expect((await refused(RESPOND, { id: req.id, approve: false }, owner)).message).toMatch(
      /already answered/,
    );
  });

  it("lets the manager post slots that artists apply to once", async () => {
    const slotInput = { title: "Opening Act Wanted", date: tomorrow(), pay: "$150" };
    expect((await refused(POST_SLOT, { venueId: "v1", input: slotInput }, ann)).code).toBe(
      "NOT_FOUND",
    );
    const { postOpenSlot: slot } = await ok(POST_SLOT, { venueId: "v1", input: slotInput }, owner);
    expect(slot).toMatchObject({ status: "OPEN", date: tomorrow() });
    expect(
      (
        await refused(
          POST_SLOT,
          { venueId: "v1", input: { ...slotInput, date: "2020-01-01" } },
          owner,
        )
      ).message,
    ).toBe("Pick today or a later date");

    const application = { artistName: "The Rest Stops", message: "Free that night!" };
    const { applyToSlot } = await ok(APPLY, { slotId: slot.id, input: application }, ann);
    expect(applyToSlot.appliedByMe).toBe(true);
    // The venue's manager hears about it in their Inbox.
    const notices = await db().notification.findMany({ where: { userId: owner } });
    expect(notices.map((n) => n.title)).toContain("The Rest Stops applied for Opening Act Wanted");
    expect((await refused(APPLY, { slotId: slot.id, input: application }, ann)).message).toMatch(
      /already applied/,
    );
    const { venue } = await ok(DASHBOARD, { id: "v1" }, owner);
    expect(venue.managedSlots[0].applications).toEqual([
      { artistName: "The Rest Stops", playerName: expect.any(String), message: "Free that night!" },
    ]);

    // Filled slots leave the venue page and take no more applications.
    await ok(
      `mutation ($id: ID!) { closeOpenSlot(id: $id, filled: true) { status } }`,
      { id: slot.id },
      owner,
    );
    expect((await ok(VENUE, { id: "v1" }, ann)).venue.openSlots).toEqual([]);
    const bob = await newUser("bob");
    expect((await refused(APPLY, { slotId: slot.id, input: application }, bob)).code).toBe(
      "NOT_FOUND",
    );

    // The band cancelled: the manager puts it back up (only theirs, only a filled one).
    const REOPEN = `mutation ($id: ID!) { reopenOpenSlot(id: $id) { status } }`;
    expect((await refused(REOPEN, { id: slot.id }, ann)).code).toBe("NOT_FOUND");
    expect((await ok(REOPEN, { id: slot.id }, owner)).reopenOpenSlot.status).toBe("OPEN");
    expect((await refused(REOPEN, { id: slot.id }, owner)).message).toBe(
      "Only a filled slot can be reopened",
    );
    expect((await ok(VENUE, { id: "v1" }, ann)).venue.openSlots).toHaveLength(1);
    expect(
      (await ok(APPLY, { slotId: slot.id, input: application }, bob)).applyToSlot.appliedByMe,
    ).toBe(true);
  });

  it("lets the manager accept an application, which books that act and fills the slot", async () => {
    const ACCEPT = `mutation ($id: ID!) {
      acceptSlotApplication(id: $id) { status applications { id artistName status } }
    }`;
    const APPLICATIONS = `query ($id: ID!) {
      venue(id: $id) { managedSlots { id status applications { id artistName status } } }
    }`;
    const bob = await newUser("bob");
    const admin = await newUser("admin", { admin: true });
    const { postOpenSlot: slot } = await ok(
      POST_SLOT,
      // Tonight: a slot for today can still be booked, and reopened.
      { venueId: "v1", input: { title: "Friday Opener", date: torontoDay() } },
      owner,
    );
    await ok(APPLY, { slotId: slot.id, input: { artistName: "The Rest Stops" } }, ann);
    await ok(APPLY, { slotId: slot.id, input: { artistName: "Bob's Band" } }, bob);
    const applications = (await ok(APPLICATIONS, { id: "v1" }, owner)).venue.managedSlots[0]
      .applications as { id: string; artistName: string; status: string }[];
    expect(applications.map((a) => a.status)).toEqual(["PENDING", "PENDING"]);
    const annApp = applications.find((a) => a.artistName === "The Rest Stops")!;
    const bobApp = applications.find((a) => a.artistName === "Bob's Band")!;

    // Only the venue's manager (or an admin) can accept; to anyone else it doesn't exist.
    expect((await refused(ACCEPT, { id: annApp.id }, ann)).code).toBe("NOT_FOUND");
    expect((await refused(ACCEPT, { id: "nope" }, owner)).code).toBe("NOT_FOUND");

    const { acceptSlotApplication: filled } = await ok(ACCEPT, { id: annApp.id }, owner);
    expect(filled.status).toBe("FILLED");
    expect(
      Object.fromEntries(filled.applications.map((a: typeof annApp) => [a.artistName, a.status])),
    ).toEqual({ "The Rest Stops": "ACCEPTED", "Bob's Band": "DECLINED" });
    expect((await ok(VENUE, { id: "v1" }, bob)).venue.openSlots).toEqual([]);
    // The booked act hears by Inbox (and email); the other applicant hears it went elsewhere.
    const titles = async (userId: string) =>
      (await db().notification.findMany({ where: { userId } })).map((n) => n.title);
    expect(await titles(ann)).toContain(
      "The Horseshoe Tavern picked The Rest Stops for Friday Opener",
    );
    expect(await titles(bob)).toContain("Friday Opener at The Horseshoe Tavern is filled");
    await emailedAbout("Friday Opener at The Horseshoe Tavern is filled", ["bob@example.com"]);
    expect((await refused(ACCEPT, { id: bobApp.id }, owner)).message).toBe(
      "This slot isn't open any more",
    );

    // The band cancelled: reopening takes them off it, and an admin books Bob instead.
    await ok(`mutation ($id: ID!) { reopenOpenSlot(id: $id) { status } }`, { id: slot.id }, owner);
    const reopened = (await ok(APPLICATIONS, { id: "v1" }, owner)).venue.managedSlots[0];
    expect(reopened.status).toBe("OPEN");
    expect(reopened.applications.map((a: typeof annApp) => a.status)).toEqual([
      "DECLINED",
      "DECLINED",
    ]);
    const { acceptSlotApplication: again } = await ok(ACCEPT, { id: bobApp.id }, admin);
    expect(again.status).toBe("FILLED");
    expect(again.applications.find((a: typeof annApp) => a.id === bobApp.id).status).toBe(
      "ACCEPTED",
    );
  });

  it("lets the manager decline an applicant, and tells waiting ones when a slot closes", async () => {
    const DECLINE = `mutation ($id: ID!) {
      declineSlotApplication(id: $id) { status applications { id artistName status } }
    }`;
    const CLOSE = `mutation ($id: ID!, $filled: Boolean!) { closeOpenSlot(id: $id, filled: $filled) { status } }`;
    const bob = await newUser("bob");
    const cat = await newUser("cat");
    const titles = async (userId: string) =>
      (await db().notification.findMany({ where: { userId } })).map((n) => n.title);
    const post = async (title: string) =>
      (await ok(POST_SLOT, { venueId: "v1", input: { title, date: tomorrow() } }, owner))
        .postOpenSlot.id as string;
    const applications = async (slotId: string) =>
      (
        await db().slotApplication.findMany({
          where: { slotId },
          select: { id: true, userId: true, status: true },
        })
      ).reduce<Record<string, { id: string; status: string }>>(
        (byUser, a) => ({ ...byUser, [a.userId]: a }),
        {},
      );

    // Declining one leaves the slot open and the others waiting; the act hears by Inbox.
    const opener = await post("Friday Opener");
    for (const [who, artistName] of [
      [ann, "The Rest Stops"],
      [bob, "Bob's Band"],
      [cat, "Cat Power Trio"],
    ]) {
      await ok(APPLY, { slotId: opener, input: { artistName } }, who);
    }
    const annApp = (await applications(opener))[ann]!;
    expect((await refused(DECLINE, { id: annApp.id }, bob)).code).toBe("NOT_FOUND");
    const { declineSlotApplication: declined } = await ok(DECLINE, { id: annApp.id }, owner);
    expect(declined.status).toBe("OPEN");
    expect(
      Object.values(await applications(opener))
        .map((a) => a.status)
        .sort(),
    ).toEqual(["DECLINED", "PENDING", "PENDING"]);
    const passed = "The Horseshoe Tavern passed on The Rest Stops for Friday Opener";
    expect(await titles(ann)).toContain(passed);
    await emailedAbout(passed, ["ann@example.com"]);
    expect((await refused(DECLINE, { id: annApp.id }, owner)).message).toBe(
      "This application was already answered",
    );

    // Mark Filled tells the ones still waiting, not the one already declined.
    await ok(CLOSE, { id: opener, filled: true }, owner);
    expect(Object.values(await applications(opener)).every((a) => a.status === "DECLINED")).toBe(
      true,
    );
    const filled = "Friday Opener at The Horseshoe Tavern is filled";
    expect(await titles(bob)).toContain(filled);
    expect(await titles(cat)).toContain(filled);
    expect(await titles(ann)).not.toContain(filled);
    await emailedAbout(filled, ["bob@example.com", "cat@example.com"]);
    expect(
      (await refused(DECLINE, { id: (await applications(opener))[bob]!.id }, owner)).message,
    ).toBe("This slot isn't open any more");

    // Cancel Slot tells them it was called off.
    const closer = await post("Sunday Closer");
    await ok(APPLY, { slotId: closer, input: { artistName: "Bob's Band" } }, bob);
    await ok(CLOSE, { id: closer, filled: false }, owner);
    const cancelled = "Sunday Closer at The Horseshoe Tavern was cancelled";
    expect(await titles(bob)).toContain(cancelled);
    await emailedAbout(cancelled, ["bob@example.com"]);
    expect((await applications(closer))[bob]!.status).toBe("DECLINED");
  });

  it("lets the manager set hours, which win over OpenStreetMap's", async () => {
    const HOURS = `mutation ($venueId: ID!, $hours: String) { setVenueHours(venueId: $venueId, hours: $hours) { hours hoursOverride } }`;
    expect((await refused(HOURS, { venueId: "v1", hours: "Mo 18:00-02:00" }, ann)).code).toBe(
      "NOT_FOUND",
    );
    expect((await refused(HOURS, { venueId: "v1", hours: "whenever" }, owner)).message).toBe(
      "Those hours couldn't be read",
    );
    const { setVenueHours } = await ok(
      HOURS,
      { venueId: "v1", hours: "Mo-Sa 18:00-02:00; Su off" },
      owner,
    );
    expect(setVenueHours).toEqual({
      hours: "Mo-Sa 18:00-02:00; Su off",
      hoursOverride: "Mo-Sa 18:00-02:00; Su off",
    });
  });
});

describe("admin tools", () => {
  it("hides a venue from everyone but admins, and lists it to put back", async () => {
    const ann = await newUser("ann");
    const admin = await newUser("boss", { admin: true });
    const HIDE = `mutation ($venueId: ID!, $hidden: Boolean!) { setVenueHidden(venueId: $venueId, hidden: $hidden) { id hidden } }`;
    expect((await refused(HIDE, { venueId: "v1", hidden: true }, ann)).code).toBe("FORBIDDEN");
    await ok(HIDE, { venueId: "v1", hidden: true }, admin);
    expect((await ok(VENUE, { id: "v1" }, ann)).venue).toBeNull();
    expect((await ok(VENUE, { id: "v1" }, admin)).venue.hidden).toBe(true);
    expect((await ok(`{ hiddenVenues { id } }`, {}, admin)).hiddenVenues).toEqual([{ id: "v1" }]);
    await ok(HIDE, { venueId: "v1", hidden: false }, admin);
    expect((await ok(VENUE, { id: "v1" }, ann)).venue.hidden).toBe(false);
  });

  it("counts things and approves waiting shows", async () => {
    const admin = await newUser("boss", { admin: true });
    const ann = await newUser("ann");
    const event = await db().event.create({
      data: {
        source: "USER",
        status: "PENDING",
        createdById: ann,
        venueId: "v1",
        title: "Waiting Show",
        artistName: "Ann",
        startsAt: new Date(Date.now() + 86_400_000),
      },
    });
    const { adminStats } = await ok(`{ adminStats { venues events players rsvps } }`, {}, admin);
    expect(adminStats.events).toBe(0);
    expect(adminStats.venues).toBeGreaterThan(0);
    expect((await ok(`{ pendingEvents { id } }`, {}, admin)).pendingEvents).toEqual([
      { id: event.id },
    ]);
    const APPROVE = `mutation ($id: ID!) { approveEvent(id: $id) { status } }`;
    expect((await refused(APPROVE, { id: event.id }, ann)).code).toBe("FORBIDDEN");
    expect((await ok(APPROVE, { id: event.id }, admin)).approveEvent.status).toBe("ACTIVE");
    expect((await ok(`{ adminStats { events } }`, {}, admin)).adminStats.events).toBe(1);
  });
});
