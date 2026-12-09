// Fills a database with starting data. `seedHandPickedVenues` is safe anywhere (it only adds
// venues that are missing); `seedSampleEvents` adds made-up events and is for local development
// and tests only.
import { addDays, torontoDay, torontoTime } from "../../lib/toronto-time";
import type { PrismaClient } from "../../generated/prisma/client";
import { HAND_PICKED_VENUES, SAMPLE_EVENTS } from "./seed-data";

/** Add the hand-picked venues that aren't in the database yet. Returns how many were added. */
export async function seedHandPickedVenues(db: PrismaClient): Promise<number> {
  const { count } = await db.venue.createMany({
    data: HAND_PICKED_VENUES.map((v) => ({ ...v, source: "SEED" as const })),
    skipDuplicates: true,
  });
  return count;
}

/**
 * Replace the sample events with fresh ones dated around `today` (Toronto), so there are always
 * shows tonight, tomorrow and yesterday. Refuses to run in production.
 */
export async function seedSampleEvents(db: PrismaClient, today = torontoDay()): Promise<number> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Sample events are for local development only");
  }
  await db.event.deleteMany({ where: { source: "SAMPLE" } });
  const { count } = await db.event.createMany({
    data: SAMPLE_EVENTS.map((e) => ({
      id: e.id,
      source: "SAMPLE" as const,
      externalId: e.id,
      venueId: e.venueId,
      artistName: e.artistName,
      title: e.title,
      startsAt: torontoTime(addDays(today, e.dayOffset), e.time),
      genres: [e.genre],
      priceMinCents: e.price * 100,
      priceMaxCents: e.price * 100,
      isFeatured: e.featured ?? false,
      links: e.links ?? {},
    })),
  });
  return count;
}
