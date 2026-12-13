// The top of the admin page for admins (owners): what's waiting, how the week went, what
// helpers did today, and the latest admin actions. Counts only; each links to where to act.

import { db } from "../db/client";
import { latestActions } from "./actions";

export type DashTile = { label: string; value: number; path: string | null };
export type HelperDay = { id: string; name: string; hides: number; flags: number };

const DAY = 24 * 60 * 60 * 1000;

export async function dashboard(now = new Date()) {
  const week = new Date(now.getTime() - 7 * DAY);
  const today = new Date(now.getTime() - DAY);
  const future = { gt: now };
  const [
    venues,
    claims,
    shows,
    reports,
    removals,
    help,
    flags,
    players,
    active,
    posted,
    checkIns,
    deleting,
    accountsDeleting,
    suspended,
    helpers,
    recent,
  ] = await Promise.all([
    db().venueSubmission.count({ where: { status: "PENDING" } }),
    db().venueClaim.count({ where: { status: "PENDING" } }),
    db().event.count({ where: { status: "PENDING", deleteAfter: null } }),
    db().showReport.count({ where: { status: "PENDING" } }),
    db().venue.count({ where: { removalRequestedAt: { not: null } } }),
    db().supportRequest.count({ where: { status: { in: ["OPEN", "LOOKING"] } } }),
    db().adminAction.count({ where: { action: "FLAG", resolvedAt: null } }),
    db().user.count({ where: { createdAt: { gte: week } } }),
    db().user.count({ where: { lastActiveAt: { gte: week } } }),
    db().event.count({ where: { source: "USER", createdAt: { gte: week } } }),
    db().checkIn.count({ where: { createdAt: { gte: week } } }),
    Promise.all([
      db().venue.count({ where: { deleteAfter: { not: null } } }),
      db().event.count({ where: { deleteAfter: { not: null } } }),
      db().artistProfile.count({ where: { deleteAfter: { not: null } } }),
    ]).then((counts) => counts.reduce((a, b) => a + b, 0)),
    db().user.count({ where: { deleteAfter: { not: null } } }),
    db().user.count({ where: { suspendedUntil: future } }),
    db().user.findMany({
      where: { role: "HELPER" },
      select: {
        id: true,
        username: true,
        profile: { select: { playerName: true } },
        adminActions: {
          where: { createdAt: { gte: today }, action: { in: ["HIDE", "FLAG"] } },
          select: { action: true },
        },
      },
      orderBy: { username: "asc" },
    }),
    latestActions(15),
  ]);

  const tile = (label: string, value: number, path: string | null = null): DashTile => ({
    label,
    value,
    path,
  });
  return {
    waiting: [
      tile("Flags from helpers", flags),
      tile("New venues to check", venues, "/admin?tab=venues"),
      tile("Venue claims", claims, "/admin?tab=claims"),
      tile("Shows waiting", shows, "/admin?tab=shows"),
      tile("Show reports", reports, "/admin?tab=hosting"),
      tile("Left by managers", removals, "/admin?tab=removals"),
      tile("Help requests", help, "/inbox"),
    ],
    week: [
      tile("New players", players),
      tile("Active players", active),
      tile("Shows posted", posted),
      tile("Check-ins", checkIns),
    ],
    cleanup: [
      tile("Deleting (30 days)", deleting),
      tile("Accounts leaving", accountsDeleting),
      tile("Suspended", suspended),
    ],
    helpers: helpers.map((h): HelperDay => ({
      id: h.id,
      name: h.profile?.playerName ?? h.username,
      hides: h.adminActions.filter((a) => a.action === "HIDE").length,
      flags: h.adminActions.filter((a) => a.action === "FLAG").length,
    })),
    recent,
  };
}
