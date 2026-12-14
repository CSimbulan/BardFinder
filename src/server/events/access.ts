// Who runs a player-made show, and who hears when it changes. Framework-free, like the rest of
// src/server.

import { showDay, showTime } from "../../lib/events";
import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";

type Client = Prisma.TransactionClient | ReturnType<typeof db>;

/** A show's fields the checks below need. */
type ShowRef = { id: string; createdById: string | null; venueId: string };

/** Whether the player can change a show: its creator, whoever runs its venue, or an admin. */
export async function managesEvent(client: Client, userId: string | null, event: ShowRef) {
  if (userId === null) return false;
  if (event.createdById === userId) return true;
  const [user, venue] = await Promise.all([
    client.user.findUnique({ where: { id: userId }, select: { role: true } }),
    client.venue.findUnique({ where: { id: event.venueId }, select: { ownerId: true } }),
  ]);
  return user?.role === "ADMIN" || venue?.ownerId === userId;
}

/** Everyone a change to a show matters to: people going and its confirmed bands' owners. */
export async function showAudience(client: Client, eventId: string, except: string | null) {
  const [rsvps, slots] = await Promise.all([
    client.rsvp.findMany({ where: { eventId }, select: { userId: true } }),
    client.lineupSlot.findMany({
      where: { eventId, status: "CONFIRMED" },
      select: { artist: { select: { userId: true } } },
    }),
  ]);
  const ids = [...rsvps.map((r) => r.userId), ...slots.map((s) => s.artist.userId)];
  return [...new Set(ids)].filter((id) => id !== except);
}

/** "Fri, Dec 12 · doors 7:00 PM · 8:00 PM to 11:00 PM" */
export function showTimesText(show: { startsAt: Date; doorsAt: Date | null; endsAt: Date | null }) {
  const parts = [showDay(show.startsAt, { comma: true })];
  if (show.doorsAt) parts.push(`doors ${showTime(show.doorsAt)}`);
  parts.push(
    show.endsAt
      ? `${showTime(show.startsAt)} to ${showTime(show.endsAt)}`
      : `starts ${showTime(show.startsAt)}`,
  );
  return parts.join(" · ");
}

/** Whether the player can say yes to shows at a venue: whoever runs it, or an admin. */
export async function decidesForVenue(client: Client, userId: string, venueId: string) {
  const [user, venue] = await Promise.all([
    client.user.findUnique({ where: { id: userId }, select: { role: true } }),
    client.venue.findUnique({ where: { id: venueId }, select: { ownerId: true } }),
  ]);
  return user?.role === "ADMIN" || (venue !== null && venue.ownerId === userId);
}

/** Who answers requests for shows at a venue: whoever runs it, or every admin if nobody does. */
export async function venueDeciders(client: Client, venueId: string) {
  const venue = await client.venue.findUnique({
    where: { id: venueId },
    select: { ownerId: true },
  });
  if (venue?.ownerId) return [venue.ownerId];
  const admins = await client.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  return admins.map((a) => a.id);
}

/** Shows waiting for the player's answer: at venues they run, or at venues nobody runs for admins. */
export function showRequestsFor(userId: string, admin: boolean): Prisma.EventWhereInput {
  const venue: Prisma.VenueWhereInput = admin
    ? { OR: [{ ownerId: userId }, { ownerId: null }] }
    : { ownerId: userId };
  return {
    status: "PENDING",
    source: "USER",
    venue,
    startsAt: { gte: new Date(Date.now() - 864e5) },
  };
}

/**
 * Keeps a player's show's artistName (what cards, search and artist pages go by) in step with its
 * lineup: the band playing last (the headliner); while nobody's confirmed, the first band the host
 * typed, or the show's title.
 */
export async function syncHeadliner(client: Client, eventId: string) {
  const event = await client.event.findUnique({
    where: { id: eventId },
    select: { source: true, title: true, artistName: true, bands: true },
  });
  if (!event || event.source !== "USER") return;
  const headliner = await client.lineupSlot.findFirst({
    where: { eventId, status: "CONFIRMED", artist: { hidden: false } },
    orderBy: [{ position: "desc" }, { createdAt: "desc" }],
    select: { artist: { select: { name: true } } },
  });
  // No band on the app's lineup yet: the first band the host typed, then the show's name.
  const artistName = headliner?.artist.name ?? event.bands[0] ?? event.title;
  if (artistName !== event.artistName) {
    await client.event.update({ where: { id: eventId }, data: { artistName } });
  }
}
