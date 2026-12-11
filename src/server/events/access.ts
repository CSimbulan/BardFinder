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
