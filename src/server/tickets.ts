import { randomBytes } from "node:crypto";
import { isOneOff } from "../lib/one-offs";
import { makeTicketCode, TICKET_CODE_LENGTH } from "../lib/tickets";
import { db, type Tx } from "./db/client";
import { notify } from "./notify";

// Going to a pop-up or house show: a free ticket, a spot under its capacity, and the waitlist.
// Other shows just record the RSVP.

const newTicketCode = () => makeTicketCode(randomBytes(TICKET_CODE_LENGTH));

/** Locks the show's row, so two people can't take the last spot at once. */
async function lockEvent(tx: Tx, eventId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
  return tx.event.findUnique({
    where: { id: eventId },
    select: { id: true, title: true, capacity: true, venue: { select: { venueType: true } } },
  });
}

/**
 * Says the player is going: "going" (with a ticket for one-offs), or "full" when a one-off has
 * no spots left. Going twice is fine.
 */
export async function joinShow(userId: string, eventId: string): Promise<"going" | "full"> {
  return db().$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (!event) return "full";
    const mine = await tx.rsvp.findUnique({ where: { userId_eventId: { userId, eventId } } });
    if (mine) return "going";
    const oneOff = isOneOff(event.venue.venueType);
    if (oneOff && event.capacity) {
      const going = await tx.rsvp.count({ where: { eventId } });
      if (going >= event.capacity) return "full";
    }
    await tx.rsvp.create({
      data: { userId, eventId, ticketCode: oneOff ? newTicketCode() : null },
    });
    await tx.waitlistEntry.deleteMany({ where: { userId, eventId } });
    return "going";
  });
}

/**
 * Says the player isn't going any more. At a one-off with a capacity, the first person waiting
 * gets the spot (and a ticket), and is told.
 */
export async function leaveShow(userId: string, eventId: string): Promise<void> {
  const promoted = await db().$transaction(async (tx) => {
    const event = await lockEvent(tx, eventId);
    const left = await tx.rsvp.deleteMany({ where: { userId, eventId } });
    if (!event || !left.count || !event.capacity || !isOneOff(event.venue.venueType)) return null;
    const going = await tx.rsvp.count({ where: { eventId } });
    if (going >= event.capacity) return null;
    const next = await tx.waitlistEntry.findFirst({
      where: { eventId },
      orderBy: { createdAt: "asc" },
    });
    if (!next) return null;
    await tx.waitlistEntry.delete({ where: { eventId_userId: { eventId, userId: next.userId } } });
    await tx.rsvp.create({
      data: { userId: next.userId, eventId, ticketCode: newTicketCode() },
    });
    return { userId: next.userId, title: event.title };
  });
  if (promoted) {
    await notify(
      [promoted.userId],
      {
        kind: "EVENT_CHANGED",
        title: `A spot opened at ${promoted.title}`,
        body: "You were next on the waitlist: you're going, and your ticket is on the show page.",
        link: `/event/${eventId}`,
      },
      { email: true },
    );
  }
}
