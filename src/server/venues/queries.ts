// Reads for the map and venue pages. Framework-free, like the rest of src/server.
import type { Prisma, PrismaClient } from "../../generated/prisma/client";
import { addDays, torontoDay, torontoTime } from "../../lib/toronto-time";
import { venuePoints, type MapVenueEntry } from "../../lib/venues";

/** Venues players can see: still in OpenStreetMap (or hand-picked), not hidden, approved. */
export const VISIBLE_VENUE: Prisma.VenueWhereInput = {
  active: true,
  hidden: false,
  approved: true,
};

/**
 * Pop-ups and house shows are on the map only while they have a show on or coming up: once the
 * last one is over the spot comes off (its page and shows are kept). A show is still "on" for a
 * day after it starts, so one that runs past midnight stays until it ends.
 */
export const onMapNow = (now = new Date()): Prisma.VenueWhereInput => ({
  OR: [
    { venueType: { notIn: ["popup", "house_show"] } },
    {
      events: {
        some: { status: "ACTIVE", startsAt: { gte: new Date(now.getTime() - 24 * 3_600_000) } },
      },
    },
  ],
});

/** Every visible venue, in the compact form the map loads (GET /api/venues). */
export async function listMapVenues(db: PrismaClient): Promise<MapVenueEntry[]> {
  const venues = await db.venue.findMany({
    where: { ...VISIBLE_VENUE, ...onMapNow() },
    select: {
      id: true,
      name: true,
      latitude: true,
      longitude: true,
      venueType: true,
      qrPoints: true,
      address: true,
      website: true,
      openingHours: true,
      hoursOverride: true,
      isSupporter: true,
    },
  });
  return venues
    .map((v) => {
      const entry: MapVenueEntry = {
        id: v.id,
        n: v.name,
        lat: v.latitude,
        lng: v.longitude,
        t: v.venueType,
        pts: venuePoints(v),
      };
      if (v.address) entry.a = v.address;
      if (v.website) entry.w = v.website;
      // Hours the venue's owner entered win over OpenStreetMap's.
      const hours = v.hoursOverride ?? v.openingHours;
      if (hours) entry.oh = hours;
      if (v.isSupporter) entry.sup = true;
      return entry;
    })
    .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

/** Start (inclusive) and end (exclusive) of a Toronto calendar day. */
export function torontoDayRange(day = torontoDay()) {
  return { gte: torontoTime(day, "00:00"), lt: torontoTime(addDays(day, 1), "00:00") };
}
