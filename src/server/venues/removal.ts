// Venues whose manager deleted their account. In the Delete Account dialog the manager chooses,
// for each venue they ran: leave it to the admins (the default), keep it on the map without a
// manager, or delete it. Venues left to the admins wait off the map, remembering who ran them,
// until an admin keeps it, gives it to someone or deletes it. Nothing happens on its own when
// the week is up: the admin page shows it as overdue. Framework-free, like the rest of src/server.

import type { Tx } from "../db/client";

/** What the departing manager chose for one venue. */
export type VenueChoice = "ADMIN" | "KEEP" | "DELETE";

export const VENUE_CHOICES: readonly VenueChoice[] = ["ADMIN", "KEEP", "DELETE"];

/** How long admins aim to take; after it the admin page marks the venue overdue. */
export const REMOVAL_DAYS = 7;

/** When an admin should have dealt with it by. */
export const removalDeadline = (requestedAt: Date) =>
  new Date(requestedAt.getTime() + REMOVAL_DAYS * 86_400_000);

/** The fields that mark a venue as waiting for an admin, cleared. */
const NOT_WAITING = {
  removalRequestedAt: null,
  formerOwnerUsername: null,
  formerOwnerEmail: null,
} as const;

/** Off the map and waiting for an admin, remembering who ran it. */
export async function leaveToAdmins(
  tx: Tx,
  venueIds: string[],
  former: { username: string; email: string },
) {
  if (!venueIds.length) return;
  await tx.venue.updateMany({
    where: { id: { in: venueIds } },
    data: {
      ownerId: null,
      hidden: true,
      removalRequestedAt: new Date(),
      formerOwnerUsername: former.username,
      formerOwnerEmail: former.email,
    },
  });
}

/** Back on the map with no manager (an admin can ask someone to run it). */
export async function keepVenue(tx: Tx, venueId: string) {
  await tx.venue.update({
    where: { id: venueId },
    data: { ...NOT_WAITING, ownerId: null, hidden: false },
  });
}

/** Someone accepted running it: it's theirs and back on the map, if it was waiting. */
export async function venueTakenOver(tx: Tx, venueId: string) {
  await tx.venue.updateMany({
    where: { id: venueId, removalRequestedAt: { not: null } },
    data: { ...NOT_WAITING, hidden: false },
  });
}

/**
 * Gone for good. Venues added through Add Venue are deleted, with their shows, requests and
 * check-ins (points already earned stay). Venues from OpenStreetMap, Ticketmaster or the
 * hand-picked list would come back with the next sync, so they're hidden with no manager
 * instead. Returns whether it was deleted (false: hidden).
 */
export async function deleteVenue(tx: Tx, venueId: string): Promise<boolean> {
  const venue = await tx.venue.findUniqueOrThrow({
    where: { id: venueId },
    select: { source: true },
  });
  if (venue.source === "USER") {
    await tx.venue.delete({ where: { id: venueId } });
    return true;
  }
  await tx.venueManagerInvite.deleteMany({ where: { venueId, status: "PENDING" } });
  await tx.venue.update({
    where: { id: venueId },
    data: { ...NOT_WAITING, ownerId: null, hidden: true },
  });
  return false;
}
