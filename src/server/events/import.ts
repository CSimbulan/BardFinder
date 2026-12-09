// Saves Ticketmaster events (already mapped by ticketmaster.ts) to the database: used by the daily
// import (scripts/sync-events.mts) and by `npm run dev:local`, which loads a saved sample.
//
// - Each Ticketmaster venue becomes one of ours: the same `tm-<id>` venue as before, else an
//   active venue with the same name close by (hand-picked or OpenStreetMap), else a new `tm-` one.
// - Events are matched by Ticketmaster's id. The import updates what Ticketmaster owns (title,
//   time, venue, price, links, cancelled or not) and never touches an admin's HIDDEN.
// - Upcoming events it hasn't seen for STALE_DAYS become REMOVED (and come back if listed again).
import type { EventStatus, Prisma, PrismaClient } from "../../generated/prisma/client";
import { torontoDay } from "../../lib/toronto-time";
import { distanceMeters } from "../../lib/venues";
import { matchCurated, nameSimilarity, namesMatch } from "../venues/osm";
import type { ImportedEvent, ImportedVenue } from "./ticketmaster";

/** How long an upcoming event can be missing from Ticketmaster before it's taken down. */
export const STALE_DAYS = 3;

/**
 * What to do when someone already posted the same show (same venue, same Toronto day, similar
 * title or artist):
 * - "keep-both": import it anyway (both show; the import's report lists the pair).
 * - "skip-imported": leave Ticketmaster's copy out (and take it down if it was imported before).
 * - "hide-user-event": import it and hide the person's post (its RSVPs stay with that post).
 */
export type DuplicatePolicy = "keep-both" | "skip-imported" | "hide-user-event";
export const DUPLICATES: DuplicatePolicy = "keep-both";

/** Statuses the import may change; anything else (HIDDEN, PENDING) was set by people. */
const IMPORT_OWNED: EventStatus[] = ["ACTIVE", "CANCELLED", "REMOVED"];

export class ImportRefused extends Error {}

export type ImportResult = {
  created: number;
  updated: number;
  unchanged: number;
  removed: number;
  venuesCreated: string[];
  /** Ticketmaster venue name → our venue it matched, by id. */
  venuesMatched: Map<string, string>;
  duplicates: { imported: string; userEvent: string; venueId: string; day: string }[];
};

type Candidate = { id: string; name: string; latitude: number; longitude: number };
type UserEvent = { id: string; title: string; artistName: string; venueId: string; day: string };

/** The same show, posted twice: same venue and day, and a title or artist that match. */
export function sameShow(
  a: { title: string; artistName: string },
  b: { title: string; artistName: string },
): boolean {
  const close = (x: string, y: string) => namesMatch(x, y) || nameSimilarity(x, y) >= 0.5;
  return (
    close(a.title, b.title) ||
    close(a.artistName, b.artistName) ||
    close(a.title, b.artistName) ||
    close(a.artistName, b.title)
  );
}

/** Our venue for a Ticketmaster venue, if there is one. */
export function matchVenue(venue: ImportedVenue, candidates: Candidate[]): Candidate | null {
  const own = candidates.find((c) => c.id === `tm-${venue.externalId}`);
  if (own) return own;
  return matchCurated(
    venue,
    candidates.filter((c) => !c.id.startsWith("tm-")),
  );
}

export async function importTicketmasterEvents(
  db: PrismaClient,
  events: ImportedEvent[],
  {
    now = new Date(),
    duplicates = DUPLICATES,
    windowEnd,
  }: { now?: Date; duplicates?: DuplicatePolicy; windowEnd?: Date } = {},
): Promise<ImportResult> {
  if (events.length === 0) {
    throw new ImportRefused(
      "Ticketmaster returned no events, which looks like a problem on their side. Nothing was written.",
    );
  }
  const result: ImportResult = {
    created: 0,
    updated: 0,
    unchanged: 0,
    removed: 0,
    venuesCreated: [],
    venuesMatched: new Map(),
    duplicates: [],
  };

  // --- Venues
  const candidates: Candidate[] = await db.venue.findMany({
    where: { OR: [{ active: true }, { id: { startsWith: "tm-" } }] },
    select: { id: true, name: true, latitude: true, longitude: true },
  });
  const venueIdFor = new Map<string, string>(); // Ticketmaster venue id → ours
  for (const { venue } of events) {
    if (venueIdFor.has(venue.externalId)) continue;
    const match = matchVenue(venue, candidates);
    if (match?.id === `tm-${venue.externalId}`) {
      // Keep the venues we made from Ticketmaster up to date (only what Ticketmaster owns).
      const moved = distanceMeters(venue, match) > 1;
      if (moved || match.name !== venue.name) {
        await db.venue.update({
          where: { id: match.id },
          data: {
            name: venue.name,
            latitude: venue.latitude,
            longitude: venue.longitude,
            address: venue.address,
            lastSyncedAt: now,
          },
        });
      }
      venueIdFor.set(venue.externalId, match.id);
    } else if (match) {
      venueIdFor.set(venue.externalId, match.id);
      result.venuesMatched.set(venue.name, match.id);
    } else {
      const id = `tm-${venue.externalId}`;
      await db.venue.create({
        data: {
          id,
          name: venue.name,
          latitude: venue.latitude,
          longitude: venue.longitude,
          address: venue.address,
          venueType: "music_venue",
          source: "TICKETMASTER",
          lastSyncedAt: now,
        },
      });
      candidates.push({ id, ...venue });
      venueIdFor.set(venue.externalId, id);
      result.venuesCreated.push(`${id} ${venue.name}`);
    }
  }

  // --- People's posts that might be the same shows
  const firstDay = Math.min(...events.map((e) => e.startsAt.getTime()));
  const lastDay = Math.max(...events.map((e) => e.startsAt.getTime()));
  const userEvents: UserEvent[] = (
    await db.event.findMany({
      where: {
        source: "USER",
        status: { in: ["ACTIVE", "CANCELLED"] },
        venueId: { in: [...new Set(venueIdFor.values())] },
        startsAt: { gte: new Date(firstDay - 86_400_000), lte: new Date(lastDay + 86_400_000) },
      },
      select: { id: true, title: true, artistName: true, venueId: true, startsAt: true },
    })
  ).map((e) => ({ ...e, day: torontoDay(e.startsAt) }));
  const twinOf = (e: ImportedEvent, venueId: string) => {
    const day = torontoDay(e.startsAt);
    return userEvents.find((u) => u.venueId === venueId && u.day === day && sameShow(e, u));
  };

  // --- Events
  const existing = new Map(
    (
      await db.event.findMany({
        where: { source: "TICKETMASTER", externalId: { in: events.map((e) => e.externalId) } },
      })
    ).map((e) => [e.externalId!, e]),
  );
  const seen: string[] = [];
  const hideUserEvents: string[] = [];
  for (const e of events) {
    const venueId = venueIdFor.get(e.venue.externalId)!;
    const before = existing.get(e.externalId);
    const twin = twinOf(e, venueId);
    if (twin) {
      result.duplicates.push({
        imported: `${e.externalId} ${e.title}`,
        userEvent: `${twin.id} ${twin.title}`,
        venueId,
        day: twin.day,
      });
      if (duplicates === "skip-imported") {
        if (before && IMPORT_OWNED.includes(before.status) && before.status !== "REMOVED") {
          await db.event.update({ where: { id: before.id }, data: { status: "REMOVED" } });
          result.removed++;
        }
        continue;
      }
      if (duplicates === "hide-user-event") hideUserEvents.push(twin.id);
    }
    seen.push(e.externalId);

    const data = {
      title: e.title,
      artistName: e.artistName,
      venueId,
      startsAt: e.startsAt,
      genres: e.genres,
      priceMinCents: e.priceMinCents,
      priceMaxCents: e.priceMaxCents,
      ticketUrl: e.ticketUrl,
      imageUrl: e.imageUrl,
    } satisfies Prisma.EventUncheckedUpdateInput;
    if (!before) {
      await db.event.create({
        data: {
          ...data,
          source: "TICKETMASTER",
          externalId: e.externalId,
          status: e.status,
          lastSeenAt: now,
        },
      });
      result.created++;
      continue;
    }
    const status = IMPORT_OWNED.includes(before.status) ? e.status : before.status;
    const changed =
      status !== before.status ||
      data.title !== before.title ||
      data.artistName !== before.artistName ||
      data.venueId !== before.venueId ||
      data.startsAt.getTime() !== before.startsAt.getTime() ||
      data.genres.join() !== before.genres.join() ||
      data.priceMinCents !== before.priceMinCents ||
      data.priceMaxCents !== before.priceMaxCents ||
      data.ticketUrl !== before.ticketUrl ||
      data.imageUrl !== before.imageUrl;
    if (changed) {
      await db.event.update({ where: { id: before.id }, data: { ...data, status } });
      result.updated++;
    } else {
      result.unchanged++;
    }
  }

  if (seen.length) {
    await db.event.updateMany({
      where: { source: "TICKETMASTER", externalId: { in: seen } },
      data: { lastSeenAt: now },
    });
  }
  if (hideUserEvents.length) {
    await db.event.updateMany({
      where: { id: { in: hideUserEvents }, status: "ACTIVE" },
      data: { status: "HIDDEN" },
    });
  }

  // --- Upcoming events Ticketmaster stopped listing (only within the dates this import covered)
  const stale = await db.event.updateMany({
    where: {
      source: "TICKETMASTER",
      status: { in: ["ACTIVE", "CANCELLED"] },
      startsAt: { gte: now, ...(windowEnd ? { lt: windowEnd } : {}) },
      lastSeenAt: { lt: new Date(now.getTime() - STALE_DAYS * 86_400_000) },
    },
    data: { status: "REMOVED" },
  });
  result.removed += stale.count;
  return result;
}
