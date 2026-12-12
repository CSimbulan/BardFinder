import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LINEUP_MAX } from "../src/lib/artists";
import { addDays, torontoDay } from "../src/lib/toronto-time";
import { recordSignIn } from "../src/server/auth/accounts";
import { outbox } from "../src/server/email";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Artist profiles and show lineups: one profile per player, organisers inviting bands, bands
// asking with the invite code, the running order and set times, and admins hiding profiles. Run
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

async function newPlayer(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name.toLowerCase()}@example.com`, "dev", options)).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return uid;
}

const SAVE = `mutation ($input: ArtistProfileInput!) {
  saveArtistProfile(input: $input) {
    id name genre bio mine hidden
    links { spotify appleMusic bandcamp soundcloud instagram website }
  }
}`;
const MINE = `{ myArtistProfile {
  id name
  invites { id event { id title } }
  requests { id event { id title } }
  upcomingShows { id title }
} }`;
const ARTIST = `query ($id: ID!) { artistProfile(id: $id) { id name hidden mine invites { id } upcomingShows { id } } }`;
const SEARCH = `query ($text: String!) { searchArtists(text: $text) { id name } }`;
const LINEUP = `id inviteCode canManageLineup
  lineup { id position setStartsAt setMinutes artist { id name } }
  lineupWaiting { id status artist { name } }`;
const EVENT = `query ($id: ID!) { event(id: $id) { ${LINEUP} } }`;
const CREATE_EVENT = `mutation ($input: EventInput!) { createEvent(input: $input) { id startsAt } }`;
const INVITE = `mutation ($eventId: ID!, $artistId: ID!) { inviteToLineup(eventId: $eventId, artistId: $artistId) { ${LINEUP} } }`;
const NEW_CODE = `mutation ($eventId: ID!) { newEventInviteCode(eventId: $eventId) { id inviteCode } }`;
const BY_CODE = `query ($code: String!) { eventByInviteCode(code: $code) { id title inviteCode } }`;
const ASK = `mutation ($code: String!) { askToJoinLineup(code: $code) { id title } }`;
const RESPOND = `mutation ($slotId: ID!, $accept: Boolean!) { respondToLineupInvite(slotId: $slotId, accept: $accept) }`;
const REVIEW = `mutation ($slotId: ID!, $approve: Boolean!) { reviewLineupRequest(slotId: $slotId, approve: $approve) { ${LINEUP} } }`;
const REMOVE = `mutation ($slotId: ID!) { removeFromLineup(slotId: $slotId) }`;
const MOVE = `mutation ($slotId: ID!, $earlier: Boolean!) { moveLineupSlot(slotId: $slotId, earlier: $earlier) { ${LINEUP} } }`;
const SET_TIME = `mutation ($slotId: ID!, $startTime: String, $minutes: Int) {
  setLineupSetTime(slotId: $slotId, startTime: $startTime, minutes: $minutes) { ${LINEUP} }
}`;
const HIDE = `mutation ($id: ID!, $hidden: Boolean!) { setArtistHidden(id: $id, hidden: $hidden) { id hidden } }`;

const showDay = () => addDays(torontoDay(), 3);

/** A show Ann organises, three days from now at 9 pm, that the venue said yes to. */
async function newShow(organiser: string, title = "Queen West Punk Night") {
  const { createEvent } = await ok(
    CREATE_EVENT,
    {
      input: {
        venueId: "v1",
        title,
        date: showDay(),
        startTime: "21:00",
        endTime: "02:00",
        genre: "punk",
        admission: "FREE",
        price: 0,
      },
    },
    organiser,
  );
  // The Horseshoe says yes (venue approval has its own tests in events.test.ts).
  await db().event.update({
    where: { id: createEvent.id },
    data: { status: "ACTIVE", approvedVenueId: "v1" },
  });
  return createEvent.id as string;
}

async function newArtist(userId: string, name: string) {
  const { saveArtistProfile } = await ok(SAVE, { input: { name, genre: "punk" } }, userId);
  return saveArtistProfile.id as string;
}

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("artist profiles", () => {
  it("one per player, with checked links, found by search and hidden by admins", async () => {
    const ann = await newPlayer("Ann");
    const { saveArtistProfile: made } = await ok(
      SAVE,
      {
        input: {
          name: "  The Rest Stops ",
          genre: "punk",
          bio: "Three-piece from Parkdale.",
          spotify: "open.spotify.com/artist/abc",
          bandcamp: "https://reststops.bandcamp.com",
          instagram: "@reststops",
          website: "",
        },
      },
      ann,
    );
    expect(made).toMatchObject({
      name: "The Rest Stops",
      mine: true,
      hidden: false,
      links: {
        spotify: "https://open.spotify.com/artist/abc",
        bandcamp: "https://reststops.bandcamp.com/",
        instagram: "https://www.instagram.com/reststops",
        website: null,
        appleMusic: null,
      },
    });

    // A link on the wrong site, a blank or too-long typed-in genre, and a missing name.
    for (const [input, message] of [
      [
        { name: "X", genre: "punk", spotify: "https://evil.example.com/spotify" },
        "Spotify links start with open.spotify.com/",
      ],
      [{ name: "X", genre: "  " }, "Type your genre"],
      [{ name: "X", genre: "x".repeat(31) }, "Keep the genre to 30 characters"],
      [{ name: " ", genre: "punk" }, "Enter your artist or band name"],
    ] as const) {
      expect((await refused(SAVE, { input }, ann)).message).toBe(message);
    }

    // Saving again changes the same profile.
    const { saveArtistProfile: again } = await ok(
      SAVE,
      { input: { name: "The Rest Stops", genre: "rock" } },
      ann,
    );
    expect(again.id).toBe(made.id);
    expect(await db().artistProfile.count()).toBe(1);

    // Names aren't reserved.
    const bob = await newPlayer("Bob");
    const bobs = await newArtist(bob, "The Rest Stops");
    expect(bobs).not.toBe(made.id);
    expect((await ok(SEARCH, { text: "rest st" }, bob)).searchArtists).toHaveLength(2);
    expect((await ok(SEARCH, { text: "r" }, bob)).searchArtists).toHaveLength(0);

    // Admins take one down: off searches and its page, but its owner still sees it.
    const admin = await newPlayer("Admin", { admin: true });
    expect((await refused(HIDE, { id: bobs, hidden: true }, ann)).code).toBe("FORBIDDEN");
    await ok(HIDE, { id: bobs, hidden: true }, admin);
    expect((await ok(SEARCH, { text: "rest" }, ann)).searchArtists).toEqual([
      { id: made.id, name: "The Rest Stops" },
    ]);
    expect((await ok(ARTIST, { id: bobs }, ann)).artistProfile).toBeNull();
    expect((await ok(ARTIST, { id: bobs }, bob)).artistProfile).toMatchObject({ hidden: true });
    expect((await ok(`{ hiddenArtists { id } }`, {}, admin)).hiddenArtists).toEqual([{ id: bobs }]);
    // Others never see an owner's invites.
    expect((await ok(ARTIST, { id: made.id }, bob)).artistProfile.invites).toBeNull();

    await ok(`mutation { deleteArtistProfile }`, {}, ann);
    expect((await ok(MINE, {}, ann)).myArtistProfile).toBeNull();
  });

  it("needs a confirmed email and a character", async () => {
    const uid = (await recordSignIn("new@example.com", "dev")).uid;
    expect((await refused(SAVE, { input: { name: "X", genre: "punk" } }, uid)).message).toBe(
      "Make your character first",
    );
  });
});

describe("lineups", () => {
  it("the organiser invites bands; they accept or decline", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const cat = await newPlayer("Cat");
    const eventId = await newShow(ann);
    const bobs = await newArtist(bob, "Bob's Band");
    const cats = await newArtist(cat, "Cat Scratch");
    const anns = await newArtist(ann, "Ann Alone");

    // Only the organiser can invite, and only they see who's waiting and the code.
    expect((await refused(INVITE, { eventId, artistId: cats }, bob)).code).toBe("NOT_FOUND");
    const { inviteToLineup } = await ok(INVITE, { eventId, artistId: bobs }, ann);
    expect(inviteToLineup.lineup).toEqual([]);
    expect(inviteToLineup.lineupWaiting).toEqual([
      expect.objectContaining({ status: "INVITED", artist: { name: "Bob's Band" } }),
    ]);
    expect((await refused(INVITE, { eventId, artistId: bobs }, ann)).message).toBe(
      "You already invited them",
    );
    const asBob = (await ok(EVENT, { id: eventId }, bob)).event;
    expect(asBob).toMatchObject({ lineupWaiting: null, inviteCode: null, canManageLineup: false });

    // Your own profile goes straight on.
    const own = (await ok(INVITE, { eventId, artistId: anns }, ann)).inviteToLineup;
    expect(own.lineup.map((s: { artist: { name: string } }) => s.artist.name)).toEqual([
      "Ann Alone",
    ]);

    // Bob accepts and goes after Ann; Cat declines.
    const { myArtistProfile } = await ok(MINE, {}, bob);
    expect(myArtistProfile.invites).toHaveLength(1);
    await ok(RESPOND, { slotId: myArtistProfile.invites[0].id, accept: true }, bob);
    await ok(INVITE, { eventId, artistId: cats }, ann);
    const catInvite = (await ok(MINE, {}, cat)).myArtistProfile.invites[0].id;
    expect((await refused(RESPOND, { slotId: catInvite, accept: true }, bob)).code).toBe(
      "NOT_FOUND",
    );
    await ok(RESPOND, { slotId: catInvite, accept: false }, cat);

    const event = (await ok(EVENT, { id: eventId }, null)).event;
    expect(event.lineup.map((s: { artist: { name: string } }) => s.artist.name)).toEqual([
      "Ann Alone",
      "Bob's Band",
    ]);
    expect((await ok(MINE, {}, bob)).myArtistProfile.upcomingShows).toEqual([
      { id: eventId, title: "Queen West Punk Night" },
    ]);

    // A hidden profile drops off the lineup everyone sees.
    const admin = await newPlayer("Admin", { admin: true });
    await ok(HIDE, { id: bobs, hidden: true }, admin);
    expect((await ok(EVENT, { id: eventId }, null)).event.lineup).toHaveLength(1);
  });

  it("bands ask with the invite code; the organiser approves or declines", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const cat = await newPlayer("Cat");
    const eventId = await newShow(ann);

    const { newEventInviteCode } = await ok(NEW_CODE, { eventId }, ann);
    const code = newEventInviteCode.inviteCode as string;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect((await refused(NEW_CODE, { eventId }, bob)).code).toBe("NOT_FOUND");

    // A profile comes first, and the code must be right.
    expect((await refused(ASK, { code }, bob)).message).toBe("Make an artist profile first");
    await newArtist(bob, "Bob's Band");
    expect((await refused(ASK, { code: "abc" }, bob)).message).toBe(
      "Invite codes are 6 letters and numbers",
    );
    expect((await refused(ASK, { code: "ZZZZZZ" }, bob)).message).toBe(
      "No upcoming show has that code",
    );
    expect((await ok(BY_CODE, { code: code.toLowerCase() }, bob)).eventByInviteCode).toMatchObject({
      id: eventId,
      inviteCode: null,
    });

    await ok(ASK, { code: `${code.slice(0, 3)}-${code.slice(3)}` }, bob);
    expect((await refused(ASK, { code }, bob)).message).toBe("You already asked to join");
    expect((await ok(MINE, {}, bob)).myArtistProfile.requests).toHaveLength(1);

    await newArtist(cat, "Cat Scratch");
    await ok(ASK, { code }, cat);
    const waiting = (await ok(EVENT, { id: eventId }, ann)).event.lineupWaiting;
    expect(waiting.map((s: { status: string }) => s.status)).toEqual(["REQUESTED", "REQUESTED"]);
    const [bobAsk, catAsk] = waiting;
    expect((await refused(REVIEW, { slotId: bobAsk.id, approve: true }, bob)).code).toBe(
      "NOT_FOUND",
    );
    const approved = (await ok(REVIEW, { slotId: bobAsk.id, approve: true }, ann))
      .reviewLineupRequest;
    expect(approved.lineup.map((s: { artist: { name: string } }) => s.artist.name)).toEqual([
      "Bob's Band",
    ]);
    await ok(REVIEW, { slotId: catAsk.id, approve: false }, ann);
    expect(await db().lineupSlot.count()).toBe(1);

    // A new code replaces the old one.
    const fresh = (await ok(NEW_CODE, { eventId }, ann)).newEventInviteCode.inviteCode;
    expect(fresh).not.toBe(code);
    expect((await ok(BY_CODE, { code }, cat)).eventByInviteCode).toBeNull();

    // An invited band using the code is simply on.
    const dan = await newPlayer("Dan");
    const dans = await newArtist(dan, "Dan Dan");
    await ok(INVITE, { eventId, artistId: dans }, ann);
    await ok(ASK, { code: fresh }, dan);
    expect((await ok(EVENT, { id: eventId }, null)).event.lineup).toHaveLength(2);

    // Bands can leave; organisers can take them off.
    const lineup = (await ok(EVENT, { id: eventId }, ann)).event.lineup;
    expect((await refused(REMOVE, { slotId: lineup[0].id }, cat)).code).toBe("NOT_FOUND");
    await ok(REMOVE, { slotId: lineup[0].id }, bob);
    await ok(REMOVE, { slotId: lineup[1].id }, ann);
    expect((await ok(EVENT, { id: eventId }, null)).event.lineup).toEqual([]);
  });

  it("running order, set times, and a full lineup", async () => {
    const ann = await newPlayer("Ann");
    const eventId = await newShow(ann);
    const bands: string[] = [];
    for (const name of ["One", "Two", "Three"]) {
      const uid = await newPlayer(name);
      bands.push(await newArtist(uid, `Band ${name}`));
      const invites = await ok(INVITE, { eventId, artistId: bands.at(-1) }, ann);
      expect(invites.inviteToLineup.lineupWaiting.length).toBeGreaterThan(0);
      const slot = (await ok(MINE, {}, uid)).myArtistProfile.invites[0].id;
      await ok(RESPOND, { slotId: slot, accept: true }, uid);
    }
    const names = (event: { lineup: { artist: { name: string } }[] }) =>
      event.lineup.map((s) => s.artist.name);
    let event = (await ok(EVENT, { id: eventId }, ann)).event;
    expect(names(event)).toEqual(["Band One", "Band Two", "Band Three"]);

    // Move Band Three earlier, then Band One later; moving past the end does nothing.
    event = (await ok(MOVE, { slotId: event.lineup[2].id, earlier: true }, ann)).moveLineupSlot;
    expect(names(event)).toEqual(["Band One", "Band Three", "Band Two"]);
    event = (await ok(MOVE, { slotId: event.lineup[0].id, earlier: false }, ann)).moveLineupSlot;
    expect(names(event)).toEqual(["Band Three", "Band One", "Band Two"]);
    event = (await ok(MOVE, { slotId: event.lineup[2].id, earlier: false }, ann)).moveLineupSlot;
    expect(names(event)).toEqual(["Band Three", "Band One", "Band Two"]);
    expect(event.lineup.map((s: { position: number }) => s.position)).toEqual([0, 1, 2]);

    // Set times: inside the show (9 pm to 2 am), after midnight included.
    const [first, , last] = event.lineup;
    event = (await ok(SET_TIME, { slotId: first.id, startTime: "21:30", minutes: 40 }, ann))
      .setLineupSetTime;
    expect(event.lineup[0]).toMatchObject({ setMinutes: 40 });
    expect(
      new Date(event.lineup[0].setStartsAt).getTime() -
        Date.parse(
          (await db().event.findUniqueOrThrow({ where: { id: eventId } })).startsAt.toISOString(),
        ),
    ).toBe(30 * 60_000);
    event = (await ok(SET_TIME, { slotId: last.id, startTime: "01:15" }, ann)).setLineupSetTime;
    expect(new Date(event.lineup[2].setStartsAt).getTime()).toBeGreaterThan(
      new Date(event.lineup[0].setStartsAt).getTime(),
    );
    expect((await refused(SET_TIME, { slotId: last.id, startTime: "12:00" }, ann)).message).toBe(
      "Sets run between 9:00 PM and 2:00 AM. Pick a time that fits.",
    );
    // The whole set has to fit before the end.
    expect(
      (await refused(SET_TIME, { slotId: last.id, startTime: "01:30", minutes: 45 }, ann)).message,
    ).toMatch(/^Sets run between/);
    expect((await refused(SET_TIME, { slotId: last.id, minutes: 2 }, ann)).message).toBe(
      "Sets are at least 5 minutes",
    );
    // Only the organiser.
    const one = (await db().artistProfile.findUniqueOrThrow({ where: { id: bands[0]! } })).userId;
    expect((await refused(SET_TIME, { slotId: first.id, minutes: 30 }, one)).code).toBe(
      "NOT_FOUND",
    );

    // Moving the show to another night clears the set times.
    await ok(
      `mutation ($id: ID!, $input: EventInput!) { updateEvent(id: $id, input: $input) { id } }`,
      {
        id: eventId,
        input: {
          venueId: "v1",
          title: "Queen West Punk Night",
          date: addDays(showDay(), 1),
          startTime: "21:00",
          endTime: "02:00",
          genre: "punk",
          admission: "FREE",
          price: 0,
        },
      },
      ann,
    );
    event = (await ok(EVENT, { id: eventId }, ann)).event;
    expect(event.lineup.every((s: { setStartsAt: string | null }) => s.setStartsAt === null)).toBe(
      true,
    );

    // The lineup holds LINEUP_MAX bands, counting open invites.
    for (let i = 3; i < LINEUP_MAX; i++) {
      const uid = await newPlayer(`Extra${i}`);
      await ok(INVITE, { eventId, artistId: await newArtist(uid, `Extra ${i}`) }, ann);
    }
    const late = await newPlayer("Late");
    expect(
      (await refused(INVITE, { eventId, artistId: await newArtist(late, "Late") }, ann)).message,
    ).toBe(`The lineup is full (${LINEUP_MAX} bands)`);
  });

  it("lets whoever runs the venue manage a show's lineup", async () => {
    const ann = await newPlayer("Ann");
    const owner = await newPlayer("Owner");
    const bob = await newPlayer("Bob");
    await db().venue.update({ where: { id: "v1" }, data: { ownerId: owner } });
    const eventId = await newShow(ann);
    const bobs = await newArtist(bob, "Bob's Band");

    expect((await ok(EVENT, { id: eventId }, owner)).event.canManageLineup).toBe(true);
    expect((await ok(EVENT, { id: eventId }, bob)).event.canManageLineup).toBe(false);
    const event = (await ok(INVITE, { eventId, artistId: bobs }, owner)).inviteToLineup;
    expect(event.lineupWaiting).toHaveLength(1);
    expect(await refused(INVITE, { eventId, artistId: bobs }, bob)).toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("can't change a cancelled show's lineup, or a show someone else made", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const eventId = await newShow(ann);
    const bobs = await newArtist(bob, "Bob's Band");
    const invited = (await ok(INVITE, { eventId, artistId: bobs }, ann)).inviteToLineup
      .lineupWaiting;
    await ok(`mutation ($id: ID!) { cancelEvent(id: $id) { id } }`, { id: eventId }, ann);
    expect((await refused(INVITE, { eventId, artistId: bobs }, ann)).message).toBe(
      "This show was cancelled",
    );
    // Its lineup stays as it was, for the record.
    expect((await refused(REMOVE, { slotId: invited[0].id }, ann)).message).toBe(
      "This show was cancelled",
    );
    expect((await refused(REMOVE, { slotId: invited[0].id }, bob)).message).toBe(
      "This show was cancelled",
    );
    expect((await ok(EVENT, { id: eventId }, ann)).event.canManageLineup).toBe(false);

    // Imported shows have no organiser here.
    const imported = await db().event.create({
      data: {
        source: "TICKETMASTER",
        externalId: "tm-1",
        title: "Big Show",
        artistName: "Big Band",
        venueId: "v1",
        startsAt: new Date(Date.now() + 3 * 86_400_000),
      },
    });
    expect((await refused(NEW_CODE, { eventId: imported.id }, ann)).code).toBe("NOT_FOUND");
  });
});

describe("lineup requests in the Inbox", () => {
  const INBOX = `{
    inboxUnread
    myLineupInvites { id artist { name } event { id title } }
    myLineupRequests { id artist { name } event { id } }
  }`;
  const HEADLINER = `query ($id: ID!) { event(id: $id) { artistName } }`;
  const titles = async (userId: string) =>
    (await db().notification.findMany({ where: { userId }, orderBy: { createdAt: "asc" } })).map(
      (n) => n.title,
    );

  it("lists invites and requests to answer, tells the other side, and keeps the headliner", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const cat = await newPlayer("Cat");
    const show = await newShow(ann);
    const bobs = await newArtist(bob, "Bob's Band");
    await newArtist(cat, "Cat Power Trio");
    expect((await ok(HEADLINER, { id: show }, ann)).event.artistName).toBe("Queen West Punk Night");

    // Ann invites Bob's band: it waits in Bob's Inbox.
    await ok(INVITE, { eventId: show, artistId: bobs }, ann);
    const bobInbox = await ok(INBOX, {}, bob);
    expect(bobInbox.inboxUnread).toBe(1);
    expect(bobInbox.myLineupInvites).toEqual([
      expect.objectContaining({
        artist: { name: "Bob's Band" },
        event: { id: show, title: "Queen West Punk Night" },
      }),
    ]);
    await ok(RESPOND, { slotId: bobInbox.myLineupInvites[0].id, accept: true }, bob);
    expect(await titles(ann)).toEqual(["Bob's Band is playing Queen West Punk Night"]);
    expect((await ok(HEADLINER, { id: show }, ann)).event.artistName).toBe("Bob's Band");

    // Cat asks with the code: it waits in Ann's Inbox.
    const { newEventInviteCode } = await ok(NEW_CODE, { eventId: show }, ann);
    await ok(ASK, { code: newEventInviteCode.inviteCode }, cat);
    const annInbox = await ok(INBOX, {}, ann);
    expect(annInbox.myLineupRequests).toEqual([
      expect.objectContaining({ artist: { name: "Cat Power Trio" }, event: { id: show } }),
    ]);
    await ok(REVIEW, { slotId: annInbox.myLineupRequests[0].id, approve: true }, ann);
    expect(await titles(cat)).toEqual([
      "Cat Power Trio is on the lineup for Queen West Punk Night",
    ]);
    expect((await ok(INBOX, {}, ann)).myLineupRequests).toEqual([]);

    // The band playing last headlines.
    expect((await ok(HEADLINER, { id: show }, ann)).event.artistName).toBe("Cat Power Trio");
  });

  it("emails invites and requests, and tells the other side when a band declines, leaves or is taken off", async () => {
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const cat = await newPlayer("Cat");
    const show = await newShow(ann);
    const bobs = await newArtist(bob, "Bob's Band");
    const cats = await newArtist(cat, "Cat Power Trio");
    outbox.length = 0;

    // An invite waits in Bob's Inbox and is emailed to him.
    await ok(INVITE, { eventId: show, artistId: bobs }, ann);
    await vi.waitFor(() =>
      expect(outbox.find((e) => e.to === "bob@example.com")?.subject).toBe(
        "You're invited to play Queen West Punk Night",
      ),
    );
    // Declining tells Ann.
    const bobInvite = (await ok(INBOX, {}, bob)).myLineupInvites[0];
    await ok(RESPOND, { slotId: bobInvite.id, accept: false }, bob);
    expect(await titles(ann)).toEqual(["Bob's Band can't play Queen West Punk Night"]);

    // Cat's request to join is emailed to Ann.
    const { newEventInviteCode } = await ok(NEW_CODE, { eventId: show }, ann);
    await ok(ASK, { code: newEventInviteCode.inviteCode }, cat);
    await vi.waitFor(() =>
      expect(outbox.find((e) => e.to === "ann@example.com")?.subject).toBe(
        "Cat Power Trio wants to play Queen West Punk Night",
      ),
    );
    const catSlot = (await ok(INBOX, {}, ann)).myLineupRequests[0];
    await ok(REVIEW, { slotId: catSlot.id, approve: true }, ann);

    // Ann takes Cat off: Cat hears. Bob joins then leaves: Ann hears.
    await ok(REMOVE, { slotId: catSlot.id }, ann);
    expect((await titles(cat)).at(-1)).toBe(
      "Cat Power Trio is off the lineup for Queen West Punk Night",
    );
    await ok(INVITE, { eventId: show, artistId: bobs }, ann);
    const again = (await ok(INBOX, {}, bob)).myLineupInvites[0];
    await ok(RESPOND, { slotId: again.id, accept: true }, bob);
    await ok(REMOVE, { slotId: again.id }, bob);
    expect((await titles(ann)).at(-1)).toBe("Bob's Band left the lineup for Queen West Punk Night");
    expect(cats).toBeTruthy();
  });

  it("tells every band the new running order when the organiser presses Notify Bands", async () => {
    const UNSENT = `query ($id: ID!) { event(id: $id) { lineupChangesUnsent lineup { id } } }`;
    const NOTIFY = `mutation ($eventId: ID!) { notifyLineupChange(eventId: $eventId) { lineupChangesUnsent } }`;
    const unsent = async (userId: string) =>
      (await ok(UNSENT, { id: show }, userId)).event.lineupChangesUnsent as boolean;
    const ann = await newPlayer("Ann");
    const bob = await newPlayer("Bob");
    const cat = await newPlayer("Cat");
    const show = await newShow(ann);
    // Ann plays her own show; Bob's and Cat's bands are invited and say yes.
    await ok(INVITE, { eventId: show, artistId: await newArtist(ann, "Ann Arbor") }, ann);
    for (const [uid, name] of [
      [bob, "Bob's Band"],
      [cat, "Cat Power Trio"],
    ] as const) {
      await ok(INVITE, { eventId: show, artistId: await newArtist(uid, name) }, ann);
      await ok(
        RESPOND,
        { slotId: (await ok(INBOX, {}, uid)).myLineupInvites[0].id, accept: true },
        uid,
      );
    }
    // Bands joining changed the running order; only Ann sees that.
    expect(await unsent(ann)).toBe(true);
    expect(await unsent(bob)).toBe(false);
    expect((await refused(NOTIFY, { eventId: show }, bob)).code).toBe("NOT_FOUND");

    // Bob's Band moves up to open, at 9:30 pm for 40 minutes.
    let { lineup } = (await ok(UNSENT, { id: show }, ann)).event;
    await ok(MOVE, { slotId: lineup[1].id, earlier: true }, ann);
    ({ lineup } = (await ok(UNSENT, { id: show }, ann)).event);
    await ok(SET_TIME, { slotId: lineup[0].id, startTime: "21:30", minutes: 40 }, ann);
    outbox.length = 0;
    expect((await ok(NOTIFY, { eventId: show }, ann)).notifyLineupChange).toEqual({
      lineupChangesUnsent: false,
    });

    // Bob and Cat each get one notice and one email; Ann made the change, so she gets none.
    const update = "Lineup update for Queen West Punk Night";
    expect((await titles(bob)).filter((t) => t === update)).toHaveLength(1);
    expect((await titles(cat)).filter((t) => t === update)).toHaveLength(1);
    expect(await titles(ann)).not.toContain(update);
    const bobs = await db().notification.findFirstOrThrow({
      where: { userId: bob, title: update },
    });
    expect(bobs.link).toBe(`/event/${show}`);
    expect(bobs.body).toContain("You play 1st of 3, at 9:30 PM for 40 min.");
    expect(bobs.body).toContain(
      "Running order:\n1. Bob's Band (you): 9:30 PM, 40 min\n2. Ann Arbor: no set time yet\n3. Cat Power Trio: no set time yet",
    );
    const cats = await db().notification.findFirstOrThrow({
      where: { userId: cat, title: update },
    });
    expect(cats.body).toContain("You play 3rd of 3. No set time yet.");
    await vi.waitFor(() =>
      expect(
        outbox
          .filter((e) => e.subject === update)
          .map((e) => e.to)
          .sort(),
      ).toEqual(["bob@example.com", "cat@example.com"]),
    );

    // Nothing new to send until something changes; saving the same set time isn't a change.
    expect(await unsent(ann)).toBe(false);
    expect((await refused(NOTIFY, { eventId: show }, ann)).message).toBe(
      "The bands already have the latest lineup",
    );
    await ok(SET_TIME, { slotId: lineup[0].id, startTime: "21:30", minutes: 40 }, ann);
    expect(await unsent(ann)).toBe(false);
    await ok(SET_TIME, { slotId: lineup[0].id, startTime: "21:45", minutes: 40 }, ann);
    expect(await unsent(ann)).toBe(true);
  });
});
