// Saves OpenStreetMap venues to the database: used by the weekly sync (scripts/sync-venues.mts)
// and by `npm run dev:local`, which loads a saved copy. osm.ts decides what to write.
import type { PrismaClient } from "../../generated/prisma/client";
import { seedHandPickedVenues } from "../db/seed";
import { planSync, type OsmVenue, type SyncPlan } from "./osm";

/** Refuse to write if OSM suddenly returns far fewer venues than last time (likely a partial answer). */
export const MAX_DROP = 0.3;

export class SyncRefused extends Error {}

export type SyncResult = {
  plan: SyncPlan;
  /** Hand-picked venues that were missing and got added first. */
  seeded: number;
};

/**
 * Brings the venues in line with `osmVenues`, in one transaction: adds new ones, updates the
 * synced fields that changed, and hides venues that left OpenStreetMap. Fields the app owns
 * (points, hidden, owner, offers, hours override, QR token) are never written.
 */
export async function syncVenues(
  db: PrismaClient,
  osmVenues: OsmVenue[],
  { force = false, now = new Date() } = {},
): Promise<SyncResult> {
  if (osmVenues.length === 0) throw new SyncRefused("OpenStreetMap returned no venues.");

  const previous = await db.venue.count({ where: { active: true, osmType: { not: null } } });
  if (!force && previous > 0 && osmVenues.length < previous * (1 - MAX_DROP)) {
    throw new SyncRefused(
      `OpenStreetMap returned ${osmVenues.length} venues, down from ${previous} last time. That ` +
        "looks like a partial answer, so nothing was written. Try again later, or use --force " +
        "if the drop is real.",
    );
  }

  // The hand-picked venues must exist first, so their ids (v1…v33), QR codes and deals keep
  // working and OSM merges into them rather than adding duplicates.
  const seeded = await seedHandPickedVenues(db);

  const rows = await db.venue.findMany({
    select: {
      id: true,
      name: true,
      latitude: true,
      longitude: true,
      address: true,
      venueType: true,
      osmAmenity: true,
      liveMusic: true,
      openingHours: true,
      phone: true,
      website: true,
      instagram: true,
      osmType: true,
      osmId: true,
      source: true,
      active: true,
      missingSince: true,
    },
  });
  const existing = rows.map((r) => ({ ...r, osmId: r.osmId === null ? null : Number(r.osmId) }));
  const plan = planSync(osmVenues, existing);

  await db.$transaction(
    async (tx) => {
      if (plan.creates.length > 0) {
        await tx.venue.createMany({
          data: plan.creates.map((v) => ({
            ...v,
            osmId: BigInt(v.osmId),
            source: "OSM" as const,
            lastSyncedAt: now,
          })),
        });
      }
      for (const { id, data } of plan.updates) {
        const { osmId, ...rest } = data;
        await tx.venue.update({
          where: { id },
          data: { ...rest, ...(osmId === undefined ? {} : { osmId: BigInt(osmId) }) },
        });
      }
      if (plan.deactivate.length > 0) {
        await tx.venue.updateMany({
          where: { id: { in: plan.deactivate } },
          data: { active: false, missingSince: now },
        });
      }
      if (plan.seen.length > 0) {
        await tx.venue.updateMany({
          where: { id: { in: plan.seen } },
          data: { lastSyncedAt: now },
        });
      }
    },
    // The first sync on a new database creates every venue in one go.
    { timeout: 120_000 },
  );

  return { plan, seeded };
}

/** The file `--out` writes and `--from` (and dev:local) reads: normalized venues plus credit. */
export type SavedVenues = {
  attribution: string;
  license: string;
  fetchedAt: string;
  venues: OsmVenue[];
};
