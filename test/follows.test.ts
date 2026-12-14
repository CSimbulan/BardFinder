import { graphql, type ExecutionResult } from "graphql";
import { beforeEach, describe, expect, it } from "vitest";
import { addDays, torontoDay } from "../src/lib/toronto-time";
import { deleteAccount, recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// Following bands: Follow + and Unfollow, and every notice followers and organisers get when a
// band plays, hosts, leaves a lineup, has its show called off, deletes its page or account, or is
// taken down by an admin and put back. Run through the real schema against a throwaway Postgres.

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

async function newPlayer(name: string, options?: { admin?: boolean }) {
  const uid = (await recordSignIn(`${name.toLowerCase()}@example.com`, "dev", options)).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return uid;
}

const SAVE = `mutation ($input: ArtistProfileInput!) { saveArtistProfile(input: $input) { id } }`;
const FOLLOW = `mutation ($id: ID!) { followArtist(id: $id) { id followerCount followedByMe } }`;
const UNFOLLOW = `mutation ($id: ID!) { unfollowArtist(id: $id) { id followerCount followedByMe } }`;
const FOLLOWING = `{ followedArtists { id name hidden } }`;
const ARTIST = `query ($id: ID!) { artistProfile(id: $id) { id followerCount followedByMe } }`;
const CREATE_EVENT = `mutation ($input: EventInput!) { createEvent(input: $input) { id status } }`;
const INVITE = `mutation ($eventId: ID!, $artistId: ID!) { inviteToLineup(eventId: $eventId, artistId: $artistId) { id } }`;
const RESPOND = `mutation ($slotId: ID!, $accept: Boolean!) { respondToLineupInvite(slotId: $slotId, accept: $accept) }`;
const REMOVE = `mutation ($slotId: ID!) { removeFromLineup(slotId: $slotId) }`;
const MOVE = `mutation ($slotId: ID!, $earlier: Boolean!) { moveLineupSlot(slotId: $slotId, earlier: $earlier) { id } }`;
const CANCEL = `mutation ($id: ID!) { cancelEvent(id: $id) { id status } }`;
const ANSWER_SHOW = `mutation ($id: ID!, $accept: Boolean!) { respondToShowRequest(id: $id, accept: $accept) { id status } }`;
const HIDE = `mutation ($id: ID!, $hidden: Boolean!) { setArtistHidden(id: $id, hidden: $hidden) { id hidden } }`;
const DELETE_BAND = `mutation { deleteArtistProfile }`;

const showInput = (title: string) => ({
  venueId: "v1",
  title,
  date: addDays(torontoDay(), 3),
  startTime: "21:00",
  endTime: "23:30",
  genre: "punk",
  admission: "FREE",
  price: 0,
});

/** A show `organiser` puts on, made live (the venue's yes has its own tests). */
async function liveShow(organiser: string, title = "Queen West Punk Night") {
  const { createEvent } = await ok(CREATE_EVENT, { input: showInput(title) }, organiser);
  await db().event.update({
    where: { id: createEvent.id },
    data: { status: "ACTIVE", approvedVenueId: "v1" },
  });
  return createEvent.id as string;
}

async function newBand(userId: string, name: string) {
  const { saveArtistProfile } = await ok(SAVE, { input: { name, genre: "punk" } }, userId);
  return saveArtistProfile.id as string;
}

/** Invite the band and have it say yes: it's on the lineup. Returns the slot's id. */
async function bookBand(organiser: string, bandPlayer: string, eventId: string, artistId: string) {
  await ok(INVITE, { eventId, artistId }, organiser);
  const slot = await db().lineupSlot.findFirstOrThrow({ where: { eventId, artistId } });
  await ok(RESPOND, { slotId: slot.id, accept: true }, bandPlayer);
  return slot.id;
}

/** The titles of the notices in a player's Inbox, oldest first, optionally of one kind. */
async function notices(userId: string, kind?: string) {
  const rows = await db().notification.findMany({
    where: { userId, ...(kind ? { kind } : {}) },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((n) => n.title);
}

beforeEach(async () => {
  await seedHandPickedVenues(db());
});

describe("following a band", () => {
  it("follows and unfollows, counts followers, and lists the bands followed", async () => {
    const [ann, bo] = [await newPlayer("Ann"), await newPlayer("Bo")];
    const band = await newBand(bo, "The Rest Stops");

    const { followArtist } = await ok(FOLLOW, { id: band }, ann);
    expect(followArtist).toMatchObject({ followerCount: 1, followedByMe: true });
    // Following twice is still one follow.
    expect((await ok(FOLLOW, { id: band }, ann)).followArtist.followerCount).toBe(1);
    expect((await ok(FOLLOWING, {}, ann)).followedArtists).toEqual([
      { id: band, name: "The Rest Stops", hidden: false },
    ]);
    // Signed out: a count, and not following.
    expect((await ok(ARTIST, { id: band }, null)).artistProfile).toMatchObject({
      followerCount: 1,
      followedByMe: false,
    });

    const { unfollowArtist } = await ok(UNFOLLOW, { id: band }, ann);
    expect(unfollowArtist).toMatchObject({ followerCount: 0, followedByMe: false });
    expect((await ok(FOLLOWING, {}, ann)).followedArtists).toEqual([]);
  });

  it("can't follow your own band, a band that's taken down, or while signed out", async () => {
    const [bo, admin, cy] = [
      await newPlayer("Bo"),
      await newPlayer("Root", { admin: true }),
      await newPlayer("Cy"),
    ];
    const band = await newBand(bo, "The Rest Stops");
    expect(await refused(FOLLOW, { id: band }, bo)).toBe("That's your own band");
    expect(await refused(FOLLOW, { id: band }, null)).toMatch(/sign in/i);
    await ok(HIDE, { id: band, hidden: true }, admin);
    expect(await refused(FOLLOW, { id: band }, cy)).toMatch(/not found/i);
  });
});

describe("what the band hears", () => {
  it("its owner is told who followed, once a day however often they tap Follow", async () => {
    const [ann, bo, cy] = [await newPlayer("Ann"), await newPlayer("Bo"), await newPlayer("Cy")];
    const band = await newBand(bo, "The Rest Stops");
    const notices = () =>
      db().notification.findMany({
        where: { userId: bo, kind: "NEW_FOLLOWER" },
        select: { title: true, link: true },
        orderBy: { createdAt: "asc" },
      });

    await ok(FOLLOW, { id: band }, ann);
    expect(await notices()).toEqual([
      { title: "Ann followed The Rest Stops", link: `/artists/${band}` },
    ]);
    // Following again, or unfollowing and following back, tells them nothing new.
    await ok(FOLLOW, { id: band }, ann);
    await ok(UNFOLLOW, { id: band }, ann);
    await ok(FOLLOW, { id: band }, ann);
    expect(await notices()).toHaveLength(1);

    await ok(FOLLOW, { id: band }, cy);
    expect((await notices()).map((n) => n.title)).toEqual([
      "Ann followed The Rest Stops",
      "Cy followed The Rest Stops",
    ]);
    // The follower isn't told anything.
    expect(await db().notification.count({ where: { userId: ann } })).toBe(0);
  });
});

describe("what followers hear", () => {
  it("“X is playing Y” once a band they follow is on a live show's lineup, and only once", async () => {
    const [org, bo, fan] = [await newPlayer("Org"), await newPlayer("Bo"), await newPlayer("Fan")];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    const show = await liveShow(org);

    // Only invited: nothing yet.
    await ok(INVITE, { eventId: show, artistId: band }, org);
    expect(await notices(fan)).toEqual([]);
    const slot = await db().lineupSlot.findFirstOrThrow({ where: { eventId: show } });
    await ok(RESPOND, { slotId: slot.id, accept: true }, bo);
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops is playing The Horseshoe Tavern",
    ]);
    const [n] = await db().notification.findMany({ where: { userId: fan } });
    expect(n).toMatchObject({ link: `/event/${show}` });
    expect(n!.body).toMatch(/^A band you follow · Queen West Punk Night · /);

    // Other changes to the lineup don't tell them again.
    await ok(MOVE, { slotId: slot.id, earlier: true }, org);
    expect(await notices(fan)).toHaveLength(1);
    // The band itself isn't told about its own show as a follower.
    expect(await notices(bo, "FOLLOWED_BAND")).toEqual([]);
  });

  it("a show waiting for its venue is announced when the venue says yes", async () => {
    const [bo, fan, admin] = [
      await newPlayer("Bo"),
      await newPlayer("Fan"),
      await newPlayer("Root", { admin: true }),
    ];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    // Bo's own show: Bo has a band, so it's hosting. Nobody runs the Horseshoe: admins answer.
    const { createEvent } = await ok(CREATE_EVENT, { input: showInput("Rest Stops Live") }, bo);
    expect(createEvent.status).toBe("PENDING");
    expect(await notices(fan)).toEqual([]);

    await ok(ANSWER_SHOW, { id: createEvent.id, accept: true }, admin);
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops is hosting a show at The Horseshoe Tavern",
    ]);
    // Bo puts their own band on it: already announced for this show, so no second notice.
    await ok(INVITE, { eventId: createEvent.id, artistId: band }, bo);
    expect(await notices(fan, "FOLLOWED_BAND")).toHaveLength(1);
  });

  it("a host who decides for the venue announces straight away", async () => {
    const [admin, fan] = [await newPlayer("Root", { admin: true }), await newPlayer("Fan")];
    const band = await newBand(admin, "Admin Band");
    await ok(FOLLOW, { id: band }, fan);
    const { createEvent } = await ok(CREATE_EVENT, { input: showInput("Admin Night") }, admin);
    expect(createEvent.status).toBe("ACTIVE");
    expect(await notices(fan)).toEqual(["Admin Band is hosting a show at The Horseshoe Tavern"]);
  });

  it("“no longer playing” when the band comes off the lineup, and told again if it rejoins", async () => {
    const [org, bo, fan, later] = [
      await newPlayer("Org"),
      await newPlayer("Bo"),
      await newPlayer("Fan"),
      await newPlayer("Later"),
    ];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    const show = await liveShow(org);
    const slot = await bookBand(org, bo, show, band);
    // Someone who follows after the announcement wasn't told it's playing, so hears nothing.
    await ok(FOLLOW, { id: band }, later);

    await ok(REMOVE, { slotId: slot }, bo);
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops is playing The Horseshoe Tavern",
      "The Rest Stops is no longer playing The Horseshoe Tavern",
    ]);
    expect(await notices(later, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops is no longer playing The Horseshoe Tavern",
    ]);

    await bookBand(org, bo, show, band);
    expect((await notices(fan, "FOLLOWED_BAND")).at(-1)).toBe(
      "The Rest Stops is playing The Horseshoe Tavern",
    );
  });

  it("hears when the show is called off, alongside the people going", async () => {
    const [org, bo, fan] = [await newPlayer("Org"), await newPlayer("Bo"), await newPlayer("Fan")];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    const show = await liveShow(org);
    await bookBand(org, bo, show, band);
    await ok(CANCEL, { id: show }, org);
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops is playing The Horseshoe Tavern",
      "Queen West Punk Night is cancelled",
    ]);
  });
});

describe("when a band leaves", () => {
  it("deleting the band tells followers and the organisers of its upcoming shows", async () => {
    const [org, org2, bo, fan] = [
      await newPlayer("Org"),
      await newPlayer("Org2"),
      await newPlayer("Bo"),
      await newPlayer("Fan"),
    ];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    const show = await liveShow(org);
    await bookBand(org, bo, show, band);
    // Only invited to another show.
    const other = await liveShow(org2, "Sunday Matinee");
    await ok(INVITE, { eventId: other, artistId: band }, org2);

    await ok(DELETE_BAND, {}, bo);
    expect(await notices(org, "LINEUP")).toContain("The Rest Stops left BardFinder");
    const [orgNote] = await db().notification.findMany({
      where: { userId: org, title: "The Rest Stops left BardFinder" },
    });
    expect(orgNote).toMatchObject({
      body: "The Rest Stops is off the lineup for Queen West Punk Night.",
      link: `/event/${show}/lineup`,
    });
    const [org2Note] = await db().notification.findMany({
      where: { userId: org2, title: "The Rest Stops left BardFinder" },
    });
    expect(org2Note!.body).toBe("The Rest Stops can't take up your invite for Sunday Matinee.");
    expect((await notices(fan, "FOLLOWED_BAND")).at(-1)).toBe("The Rest Stops has left BardFinder");
    expect((await ok(FOLLOWING, {}, fan)).followedArtists).toEqual([]);
    expect(await db().lineupSlot.count()).toBe(0);
  });

  it("deleting the player's account does the same", async () => {
    const [org, bo, fan] = [await newPlayer("Org"), await newPlayer("Bo"), await newPlayer("Fan")];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    await bookBand(org, bo, await liveShow(org), band);
    await deleteAccount(bo, undefined);
    expect(await notices(org, "LINEUP")).toContain("The Rest Stops left BardFinder");
    expect((await notices(fan)).at(-1)).toBe("The Rest Stops has left BardFinder");
  });

  it("taken down by an admin: followers keep following and hear when it's back", async () => {
    const [org, bo, fan, admin] = [
      await newPlayer("Org"),
      await newPlayer("Bo"),
      await newPlayer("Fan"),
      await newPlayer("Root", { admin: true }),
    ];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    await bookBand(org, bo, await liveShow(org), band);

    await ok(HIDE, { id: band, hidden: true }, admin);
    expect((await notices(fan)).at(-1)).toBe("The Rest Stops has been taken off BardFinder");
    expect(await notices(org, "LINEUP")).toContain("The Rest Stops was taken down by an admin");
    expect((await ok(FOLLOWING, {}, fan)).followedArtists).toEqual([
      { id: band, name: "The Rest Stops", hidden: true },
    ]);
    // Hiding again changes nothing and tells nobody.
    const before = await db().notification.count();
    await ok(HIDE, { id: band, hidden: true }, admin);
    expect(await db().notification.count()).toBe(before);

    await ok(HIDE, { id: band, hidden: false }, admin);
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops is playing The Horseshoe Tavern",
      "The Rest Stops has been taken off BardFinder",
      "The Rest Stops is back on BardFinder",
    ]);
    expect(await notices(org, "LINEUP")).toContain("The Rest Stops is back on your lineup");
  });

  it("a band taken down isn't announced, and is announced once it's back", async () => {
    const [org, bo, fan, admin] = [
      await newPlayer("Org"),
      await newPlayer("Bo"),
      await newPlayer("Fan"),
      await newPlayer("Root", { admin: true }),
    ];
    const band = await newBand(bo, "The Rest Stops");
    await ok(FOLLOW, { id: band }, fan);
    const show = await liveShow(org);
    // On the lineup before anyone told the followers (as if the show went live later).
    await db().lineupSlot.create({ data: { eventId: show, artistId: band, status: "CONFIRMED" } });
    await ok(HIDE, { id: band, hidden: true }, admin);
    await ok(CANCEL, { id: await liveShow(org, "Other") }, org); // unrelated activity
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops has been taken off BardFinder",
    ]);

    await ok(HIDE, { id: band, hidden: false }, admin);
    expect(await notices(fan, "FOLLOWED_BAND")).toEqual([
      "The Rest Stops has been taken off BardFinder",
      "The Rest Stops is back on BardFinder",
      "The Rest Stops is playing The Horseshoe Tavern",
    ]);
  });
});

describe("a band's page", () => {
  const INFO = `query ($id: ID!) { artistProfile(id: $id) {
    upcomingShows { id } pastShows { id } pastShowCount
    venuesPlayed { venueId name shows }
  } }`;

  it("shows its next shows, played and hosted, and where it has played", async () => {
    const [org, bo] = [await newPlayer("Org"), await newPlayer("Bo")];
    const band = await newBand(bo, "The Rest Stops");
    const upcoming = await liveShow(org);
    await bookBand(org, bo, upcoming, band);
    // Bo's own show, hosted, not on its lineup.
    const hosted = await liveShow(bo, "Rest Stops Live");
    // Three past shows: two at the Horseshoe, one at another venue.
    const venues = await db().venue.findMany({ take: 2, orderBy: { id: "asc" } });
    const past = [];
    for (const [i, venueId] of [venues[0]!.id, venues[0]!.id, venues[1]!.id].entries()) {
      const e = await db().event.create({
        data: {
          source: "USER",
          status: "ACTIVE",
          title: `Old Show ${i}`,
          artistName: "The Rest Stops",
          venueId,
          createdById: org,
          startsAt: new Date(Date.now() - (i + 2) * 86_400_000),
        },
      });
      await db().lineupSlot.create({
        data: { eventId: e.id, artistId: band, status: "CONFIRMED" },
      });
      past.push(e.id);
    }

    const { artistProfile } = await ok(INFO, { id: band }, null);
    expect(artistProfile.upcomingShows.map((e: { id: string }) => e.id).sort()).toEqual(
      [upcoming, hosted].sort(),
    );
    expect(artistProfile.pastShows.map((e: { id: string }) => e.id)).toEqual(past);
    expect(artistProfile.pastShowCount).toBe(3);
    expect(artistProfile.venuesPlayed).toEqual([
      { venueId: venues[0]!.id, name: venues[0]!.name, shows: 2 },
      { venueId: venues[1]!.id, name: venues[1]!.name, shows: 1 },
    ]);
  });
});
