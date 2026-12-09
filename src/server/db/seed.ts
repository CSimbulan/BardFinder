// Fills a database with starting data. `seedHandPickedVenues` is safe anywhere (it only adds
// venues that are missing); `seedSampleEvents` adds made-up events and is for local development
// and tests only.
import { addDays, dayAsDate, torontoDay, torontoTime } from "../../lib/toronto-time";
import { importTicketmasterEvents } from "../events/import";
import { mapTicketmasterEvent, type SavedTicketmaster, type TmEvent } from "../events/ticketmaster";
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

/**
 * Import a saved Ticketmaster sample (prisma/seed/ticketmaster-sample.json, made-up shows) with its
 * dates moved so its first day is `today`. Refuses to run in production.
 */
export async function seedSampleTicketmaster(
  db: PrismaClient,
  saved: SavedTicketmaster,
  today = torontoDay(),
): Promise<number> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The Ticketmaster sample is for local development only");
  }
  const shift = Math.round(
    (dayAsDate(today).getTime() - dayAsDate(torontoDay(new Date(saved.fetchedAt))).getTime()) /
      86_400_000,
  );
  const events = saved.events.flatMap((raw) => {
    const start = raw.dates?.start;
    const moved: TmEvent =
      start?.localDate && raw.dates
        ? {
            ...raw,
            dates: {
              ...raw.dates,
              start: {
                ...start,
                localDate: addDays(start.localDate, shift),
                dateTime:
                  start.dateTime && start.localTime
                    ? torontoTime(
                        addDays(start.localDate, shift),
                        start.localTime.slice(0, 5),
                      ).toISOString()
                    : undefined,
              },
            },
          }
        : raw;
    const m = mapTicketmasterEvent(moved);
    return "event" in m ? [m.event] : [];
  });
  const now = new Date();
  const result = await importTicketmasterEvents(db, events, { now, windowEnd: now });
  return result.created + result.updated + result.unchanged;
}
