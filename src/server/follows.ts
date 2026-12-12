// Following bands (Follow+ on a band's page), and what followers hear. Framework-free, like the
// rest of src/server.
//
// Followers are told, in their Inbox:
// - when a band they follow is confirmed on a listed, upcoming show's lineup ("X is playing Y"),
//   or its player puts on a show that goes live ("X is hosting a show at Y"). Once per band and
//   show (a ShowAnnouncement row remembers it), however the show got there: made live straight
//   away, said yes to by its venue, republished, or the band joining the lineup later;
// - when that show changes or is called off (with the people going), or the band comes off its
//   lineup ("X is no longer playing Y"): only followers already told about it;
// - when the band leaves BardFinder (its profile or its player's account is deleted: the follows
//   go with it) or an admin takes it down (the follows stay; followers hear when it's back).
// Bands taken down are never announced. Players aren't told about their own band.
//
// The shows' organisers hear when a band on their lineup (or invited, or asking) leaves or is
// taken down, and when a taken-down band is back.

import type { Prisma } from "../generated/prisma/client";
import { db } from "./db/client";
import { showTimesText } from "./events/access";
import { notify } from "./notify";
import { torontoDayRange, VISIBLE_VENUE } from "./venues/queries";

type Client = Prisma.TransactionClient | ReturnType<typeof db>;

const startOfToday = () => torontoDayRange().gte;

/** Shows still to come that a band leaving or coming back matters to. */
const UPCOMING_SHOW = (): Prisma.EventWhereInput => ({
  status: { in: ["ACTIVE", "PENDING", "DRAFT"] },
  startsAt: { gte: startOfToday() },
});

/** Ids of the players following a band, but not the band's own player. */
async function followerIds(client: Client, artistId: string, except: string[] = []) {
  const rows = await client.artistFollow.findMany({
    where: { artistId, userId: { notIn: except } },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

/**
 * Tell followers about any band on this show they haven't heard about yet: its confirmed bands
 * ("playing") and, if its creator has a band, that band ("hosting"). Only for a show that's live
 * (listed, at a visible venue) and still to come. Safe to call after any change: it does nothing
 * for bands already announced.
 */
export async function announceShow(client: Client, eventId: string): Promise<void> {
  const event = await client.event.findFirst({
    where: {
      id: eventId,
      status: "ACTIVE",
      startsAt: { gte: startOfToday() },
      venue: VISIBLE_VENUE,
    },
    select: {
      id: true,
      title: true,
      startsAt: true,
      doorsAt: true,
      endsAt: true,
      venue: { select: { name: true } },
      createdBy: { select: { artistProfile: { select: { id: true, hidden: true } } } },
      lineup: {
        where: { status: "CONFIRMED", artist: { hidden: false } },
        select: { artistId: true },
      },
      announcements: { select: { artistId: true } },
    },
  });
  if (!event) return;
  const told = new Set(event.announcements.map((a) => a.artistId));
  const host = event.createdBy?.artistProfile;
  const bands = new Map<string, "playing" | "hosting">();
  if (host && !host.hidden) bands.set(host.id, "hosting");
  for (const slot of event.lineup) bands.set(slot.artistId, "playing");
  const fresh = [...bands].filter(([artistId]) => !told.has(artistId));
  if (!fresh.length) return;

  await client.showAnnouncement.createMany({
    data: fresh.map(([artistId]) => ({ eventId, artistId })),
    skipDuplicates: true,
  });
  const when = showTimesText(event);
  for (const [artistId, role] of fresh) {
    const artist = await client.artistProfile.findUniqueOrThrow({
      where: { id: artistId },
      select: { name: true, userId: true },
    });
    const ids = await followerIds(client, artistId, [artist.userId]);
    await notify(
      ids,
      {
        kind: "FOLLOWED_BAND",
        title:
          role === "hosting"
            ? `${artist.name} is hosting a show at ${event.venue.name}`
            : `${artist.name} is playing ${event.venue.name}`,
        body: `A band you follow · ${event.title} · ${when}.`,
        link: `/event/${event.id}`,
      },
      { tx: txOf(client) },
    );
  }
}

/** Followers of the bands announced for a show: they hear when it changes or is called off. */
export async function announcedFollowerIds(client: Client, eventId: string) {
  const rows = await client.artistFollow.findMany({
    where: { artist: { hidden: false, announced: { some: { eventId } } } },
    select: { userId: true },
  });
  return [...new Set(rows.map((r) => r.userId))];
}

/**
 * A band came off a show's lineup: if its followers were told it's playing, tell them it isn't
 * (while the show is still to come), and forget it was announced so it's told again if it rejoins.
 */
export async function unannounce(client: Client, eventId: string, artistId: string) {
  const row = await client.showAnnouncement.findUnique({
    where: { eventId_artistId: { eventId, artistId } },
    select: {
      artist: { select: { name: true, userId: true, hidden: true } },
      event: {
        select: {
          id: true,
          title: true,
          startsAt: true,
          createdById: true,
          venue: { select: { name: true } },
          createdBy: { select: { artistProfile: { select: { id: true } } } },
        },
      },
    },
  });
  if (!row) return;
  // Still hosting it: followers were told about the show, and it's still theirs.
  if (row.event.createdBy?.artistProfile?.id === artistId) return;
  await client.showAnnouncement.delete({ where: { eventId_artistId: { eventId, artistId } } });
  if (row.artist.hidden || row.event.startsAt < startOfToday()) return;
  const ids = await followerIds(client, artistId, [row.artist.userId]);
  await notify(
    ids,
    {
      kind: "FOLLOWED_BAND",
      title: `${row.artist.name} is no longer playing ${row.event.venue.name}`,
      body: `They're off the lineup for ${row.event.title}.`,
      link: `/event/${row.event.id}`,
    },
    { tx: txOf(client) },
  );
}

/**
 * A band is leaving: its profile or its player's account is being deleted ("deleted"), or an
 * admin is taking it down ("hidden"). Call before the change. Tells its followers, and the
 * organisers of shows still to come where it's on the lineup, invited or asking to join.
 */
export async function bandLeaving(client: Client, artistId: string, why: "deleted" | "hidden") {
  const artist = await client.artistProfile.findUnique({
    where: { id: artistId },
    select: { name: true, userId: true, hidden: true },
  });
  if (!artist || artist.hidden) return; // already taken down: everyone was told then
  const slots = await client.lineupSlot.findMany({
    where: { artistId, event: UPCOMING_SHOW() },
    select: { status: true, event: { select: { id: true, title: true, createdById: true } } },
  });
  for (const { status, event } of slots) {
    if (!event.createdById || event.createdById === artist.userId) continue;
    const what =
      status === "CONFIRMED"
        ? "is off the lineup"
        : status === "INVITED"
          ? "can't take up your invite"
          : "has dropped their request to join";
    await notify(
      [event.createdById],
      {
        kind: "LINEUP",
        title:
          why === "deleted"
            ? `${artist.name} left BardFinder`
            : `${artist.name} was taken down by an admin`,
        body: `${artist.name} ${what} for ${event.title}.`,
        link: `/event/${event.id}/lineup`,
      },
      { tx: txOf(client) },
    );
  }
  const ids = await followerIds(client, artistId, [artist.userId]);
  await notify(
    ids,
    why === "deleted"
      ? {
          kind: "FOLLOWED_BAND",
          title: `${artist.name} has left BardFinder`,
          body: "A band you followed deleted their page, so you no longer follow them.",
          link: "/following",
        }
      : {
          kind: "FOLLOWED_BAND",
          title: `${artist.name} has been taken off BardFinder`,
          body: "An admin took their page down. You'll still follow them if they come back.",
          link: "/following",
        },
    { tx: txOf(client) },
  );
}

/** An admin put a taken-down band back: tell its followers and its upcoming shows' organisers. */
export async function bandBack(client: Client, artistId: string) {
  const artist = await client.artistProfile.findUniqueOrThrow({
    where: { id: artistId },
    select: { name: true, userId: true },
  });
  const slots = await client.lineupSlot.findMany({
    where: { artistId, status: "CONFIRMED", event: UPCOMING_SHOW() },
    select: { event: { select: { id: true, title: true, createdById: true } } },
  });
  for (const { event } of slots) {
    if (!event.createdById || event.createdById === artist.userId) continue;
    await notify(
      [event.createdById],
      {
        kind: "LINEUP",
        title: `${artist.name} is back on your lineup`,
        body: `An admin put them back, so they're on the lineup for ${event.title} again.`,
        link: `/event/${event.id}/lineup`,
      },
      { tx: txOf(client) },
    );
  }
  await notify(
    await followerIds(client, artistId, [artist.userId]),
    {
      kind: "FOLLOWED_BAND",
      title: `${artist.name} is back on BardFinder`,
      body: "A band you follow is back. You'll hear when they play.",
      link: `/artists/${artistId}`,
    },
    { tx: txOf(client) },
  );
  // Shows they were already on: followers hear about any they missed while it was down.
  const events = await client.event.findMany({
    where: {
      OR: [
        { lineup: { some: { artistId, status: "CONFIRMED" } } },
        { createdBy: { artistProfile: { id: artistId } } },
      ],
      status: "ACTIVE",
      startsAt: { gte: startOfToday() },
    },
    select: { id: true },
  });
  for (const e of events) await announceShow(client, e.id);
}

/** The transaction to write notices in, when `client` is one (not the plain client). */
function txOf(client: Client): Prisma.TransactionClient | undefined {
  return "$transaction" in client ? undefined : client;
}
