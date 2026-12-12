import { CODE_MAX, CODE_MIN, type HostedShow, hostRecord, makeShowCode } from "../lib/hosting";
import type { Tx } from "./db/client";
import type { PrismaClient } from "../generated/prisma/client";

// The server side of hosting: new show codes, and a host's record from their shows (see
// src/lib/hosting.ts for the rules).

type Db = PrismaClient | Tx;

/** Tries per length before a code gets a character longer. */
const TRIES_PER_LENGTH = 8;

/**
 * A show code nobody has had: not on a submission, not on a show (codes are never reused, so
 * a printed link never points at someone else's show).
 */
export async function newShowCode(db: Db): Promise<string> {
  for (let length = CODE_MIN; length <= CODE_MAX; length++) {
    for (let i = 0; i < TRIES_PER_LENGTH; i++) {
      const code = makeShowCode(length);
      const [submission, event] = await Promise.all([
        db.venueSubmission.findUnique({ where: { showCode: code }, select: { id: true } }),
        db.event.findUnique({ where: { showCode: code }, select: { id: true } }),
      ]);
      if (!submission && !event) return code;
    }
  }
  throw new Error("Ran out of show codes");
}

/** The pop-ups and house shows a player ran, as the trust ladder sees them. */
export async function hostedShows(db: Db, userId: string): Promise<HostedShow[]> {
  const events = await db.event.findMany({
    where: {
      createdById: userId,
      venue: { venueType: { in: ["popup", "house_show"] } },
      status: { in: ["ACTIVE", "CANCELLED"] },
    },
    select: {
      id: true,
      startsAt: true,
      status: true,
      updatedAt: true,
      checkIns: { select: { userId: true }, distinct: ["userId"] },
      ratings: { select: { up: true } },
      reports: { where: { status: "APPROVED" }, select: { reviewedAt: true } },
    },
  });
  return events.map((e) => ({
    startsAt: e.startsAt,
    status: e.status,
    // Shows don't keep when they were cancelled; the last change is close enough.
    cancelledAt: e.status === "CANCELLED" ? e.updatedAt : null,
    people: e.checkIns.length,
    ups: e.ratings.filter((r) => r.up).length,
    downs: e.ratings.filter((r) => !r.up).length,
    upheldReports: e.reports.length,
    lastUpheldAt:
      e.reports
        .map((r) => r.reviewedAt)
        .filter((d): d is Date => d !== null)
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
  }));
}

/** Where a player stands as a host. */
export async function hostRecordFor(db: Db, userId: string, now = new Date()) {
  const [shows, profile] = await Promise.all([
    hostedShows(db, userId),
    db.profile.findUnique({ where: { userId }, select: { approvedHostAt: true } }),
  ]);
  return hostRecord(shows, profile?.approvedHostAt ?? null, now);
}

/** Pop-ups and house shows a player runs that are coming up (for the Trusted limit). */
export const upcomingHosted = (db: Db, userId: string) =>
  db.event.count({
    where: {
      createdById: userId,
      venue: { venueType: { in: ["popup", "house_show"] } },
      status: "ACTIVE",
      startsAt: { gte: new Date() },
    },
  });
