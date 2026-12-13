// What admins and helpers can do in the admin tools. Every action is written to the admin log
// (AdminAction) with a reason, and whoever runs the thing is told in their Inbox. Owners (role
// ADMIN) can do everything here; helpers (role HELPER) can only flag things and hide a few a day.

import type { Prisma } from "../../generated/prisma/client";
import { type AdminKind, adminPath } from "../../lib/admin";
import { db } from "../db/client";
import { notify } from "../notify";

type Tx = Prisma.TransactionClient;

export type StaffLevel = "OWNER" | "HELPER";

/** Hides a helper can make in 24 hours; past that an owner has to. */
export const HELPER_HIDES_PER_DAY = 20;
/** Reasons are required and kept short. */
export const REASON_MIN = 3;
export const REASON_MAX = 500;

export class AdminActionError extends Error {}
const refuse = (message: string): never => {
  throw new AdminActionError(message);
};

/** Owner, helper, or null for everyone else. */
export async function staffLevel(userId: string | null): Promise<StaffLevel | null> {
  if (!userId) return null;
  const user = await db().user.findUnique({ where: { id: userId }, select: { role: true } });
  return user?.role === "ADMIN" ? "OWNER" : user?.role === "HELPER" ? "HELPER" : null;
}

export function cleanReason(reason: string): string {
  const text = reason.trim().replace(/\s+/g, " ");
  if (text.length < REASON_MIN) refuse("Say why, in a few words");
  if (text.length > REASON_MAX) refuse(`Keep the reason under ${REASON_MAX} letters`);
  return text;
}

export async function logAction(
  tx: Tx,
  entry: {
    adminId: string;
    kind: AdminKind;
    targetId: string;
    action: string;
    reason: string;
    changes?: Record<string, [unknown, unknown]> | null;
  },
) {
  return tx.adminAction.create({
    data: {
      adminId: entry.adminId,
      kind: entry.kind,
      targetId: entry.targetId,
      action: entry.action,
      reason: entry.reason,
      changes: (entry.changes ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

/** Who runs a venue, show or band, and whether that's an admin or helper (helpers can't touch those). */
async function runnerOf(kind: AdminKind, id: string) {
  const staff = { select: { id: true, role: true } } as const;
  if (kind === "venue") {
    const v = await db().venue.findUnique({
      where: { id },
      select: { name: true, hidden: true, deleteAfter: true, owner: staff },
    });
    return (
      v && {
        name: v.name,
        hidden: v.hidden,
        deleting: !!v.deleteAfter,
        runner: v.owner,
        path: `/venue/${id}`,
      }
    );
  }
  if (kind === "show") {
    const e = await db().event.findUnique({
      where: { id },
      select: { title: true, status: true, deleteAfter: true, createdBy: staff },
    });
    return (
      e && {
        name: e.title,
        hidden: e.status === "HIDDEN",
        deleting: !!e.deleteAfter,
        runner: e.createdBy,
        path: `/event/${id}`,
      }
    );
  }
  if (kind === "band") {
    const a = await db().artistProfile.findUnique({
      where: { id },
      select: { name: true, hidden: true, deleteAfter: true, user: staff },
    });
    return (
      a && {
        name: a.name,
        hidden: a.hidden,
        deleting: !!a.deleteAfter,
        runner: a.user,
        path: `/artists/${id}`,
      }
    );
  }
  return null;
}

const NOUN: Record<AdminKind, string> = {
  venue: "venue",
  show: "show",
  player: "account",
  band: "band page",
};

/**
 * Take a venue, show or band page off the app, or put it back. Helpers can only hide, at most
 * HELPER_HIDES_PER_DAY a day, and never something an admin or helper runs.
 */
export async function setHidden(
  adminId: string,
  level: StaffLevel,
  kind: AdminKind,
  id: string,
  hidden: boolean,
  reasonText: string,
) {
  const reason = cleanReason(reasonText);
  if (kind === "player") refuse("Accounts can't be hidden");
  const thing = (await runnerOf(kind, id)) ?? refuse("It doesn't exist any more");
  if (thing.deleting) refuse("It's waiting to be deleted. Restore it instead");
  if (thing.hidden === hidden) refuse(hidden ? "It's already hidden" : "It isn't hidden");
  if (level === "HELPER") {
    if (!hidden) refuse("Only admins can put things back. Flag it instead");
    if (thing.runner && thing.runner.role !== "USER")
      refuse("Ask an admin: this one's run by staff");
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const today = await db().adminAction.count({
      where: { adminId, action: "HIDE", createdAt: { gte: since } },
    });
    if (today >= HELPER_HIDES_PER_DAY) {
      refuse(`Helpers can hide ${HELPER_HIDES_PER_DAY} things a day. Flag it for an admin`);
    }
  }

  await db().$transaction(async (tx) => {
    let changes: Record<string, [unknown, unknown]>;
    if (kind === "venue") {
      await tx.venue.update({ where: { id }, data: { hidden } });
      changes = { hidden: [!hidden, hidden] };
    } else if (kind === "band") {
      await tx.artistProfile.update({ where: { id }, data: { hidden } });
      changes = { hidden: [!hidden, hidden] };
    } else {
      // A show goes back to what it was before it was hidden (waiting shows stay waiting).
      const before = (await tx.event.findUniqueOrThrow({ where: { id }, select: { status: true } }))
        .status;
      let after: typeof before = "HIDDEN";
      if (!hidden) {
        const last = await tx.adminAction.findFirst({
          where: { kind: "show", targetId: id, action: "HIDE" },
          orderBy: { createdAt: "desc" },
          select: { changes: true },
        });
        const was = (last?.changes as { status?: [string, string] } | null)?.status?.[0];
        after = was === "PENDING" || was === "CANCELLED" ? was : "ACTIVE";
      }
      await tx.event.update({ where: { id }, data: { status: after } });
      changes = { status: [before, after] };
    }
    await logAction(tx, {
      adminId,
      kind,
      targetId: id,
      action: hidden ? "HIDE" : "SHOW",
      reason,
      changes,
    });
    if (thing.runner && thing.runner.id !== adminId) {
      await notify(
        [thing.runner.id],
        {
          kind: "ADMIN_CHANGE",
          title: hidden
            ? `BardFinder hid your ${NOUN[kind]}`
            : `Your ${NOUN[kind]} is back on BardFinder`,
          body: hidden
            ? `“${thing.name}” is hidden for now. Reason: ${reason} If you think this is a mistake, tell us from Help in the menu.`
            : `“${thing.name}” can be seen again. Reason: ${reason}`,
          link: thing.path,
        },
        { tx },
      );
    }
  });
}

/** Venue details admins can correct. */
export type VenueEdit = {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
  instagram?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

const FIELD_LABEL: Record<keyof VenueEdit, string> = {
  name: "name",
  address: "address",
  phone: "phone",
  website: "website",
  instagram: "Instagram",
  latitude: "pin",
  longitude: "pin",
};

/** Toronto and around: a pin outside this is almost certainly a typo. */
const inArea = (lat: number, lng: number) => lat > 43 && lat < 44.5 && lng > -80.5 && lng < -78.5;

/** Owners: correct a venue's details. Only the fields given change. */
export async function editVenue(adminId: string, id: string, edit: VenueEdit, reasonText: string) {
  const reason = cleanReason(reasonText);
  const venue =
    (await db().venue.findUnique({
      where: { id },
      select: {
        name: true,
        address: true,
        phone: true,
        website: true,
        instagram: true,
        latitude: true,
        longitude: true,
        ownerId: true,
      },
    })) ?? refuse("It doesn't exist any more");

  const data: Prisma.VenueUpdateInput = {};
  const changes: Record<string, [unknown, unknown]> = {};
  for (const key of ["name", "address", "phone", "website", "instagram"] as const) {
    if (edit[key] === undefined) continue;
    const value = edit[key]?.trim() || null;
    if (key === "name" && !value) refuse("A venue needs a name");
    if (value && value.length > 200) refuse(`That ${FIELD_LABEL[key]} is too long`);
    if (value !== venue[key]) {
      data[key] = value as string;
      changes[key] = [venue[key], value];
    }
  }
  if (edit.latitude != null || edit.longitude != null) {
    const lat = edit.latitude ?? venue.latitude;
    const lng = edit.longitude ?? venue.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inArea(lat, lng)) {
      refuse("That pin isn't in the Toronto area");
    }
    if (lat !== venue.latitude || lng !== venue.longitude) {
      data.latitude = lat;
      data.longitude = lng;
      changes.pin = [
        `${venue.latitude.toFixed(5)}, ${venue.longitude.toFixed(5)}`,
        `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      ];
    }
  }
  if (!Object.keys(changes).length) refuse("Nothing changed");

  await db().$transaction(async (tx) => {
    await tx.venue.update({ where: { id }, data });
    await logAction(tx, { adminId, kind: "venue", targetId: id, action: "EDIT", reason, changes });
    if (venue.ownerId && venue.ownerId !== adminId) {
      const what = [
        ...new Set(Object.keys(changes).map((k) => FIELD_LABEL[k as keyof VenueEdit] ?? k)),
      ];
      await notify(
        [venue.ownerId],
        {
          kind: "ADMIN_CHANGE",
          title: "BardFinder updated your venue",
          body: `Changed on “${data.name ?? venue.name}”: ${what.join(", ")}. Reason: ${reason}`,
          link: `/venue/${id}`,
        },
        { tx },
      );
    }
  });
}

/** Owners: mark a venue as checked and still open today. */
export async function renewVenue(adminId: string, id: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  if (!(await db().venue.count({ where: { id } }))) refuse("It doesn't exist any more");
  const now = new Date();
  await db().$transaction(async (tx) => {
    await tx.venue.update({ where: { id }, data: { checkedAt: now, active: true } });
    await logAction(tx, {
      adminId,
      kind: "venue",
      targetId: id,
      action: "RENEW",
      reason,
    });
  });
}

/** Helpers and owners: ask an owner to look at something. */
export async function flag(adminId: string, kind: AdminKind, id: string, noteText: string) {
  const reason = cleanReason(noteText);
  const exists =
    kind === "player"
      ? await db().user.count({ where: { id } })
      : (await runnerOf(kind, id))
        ? 1
        : 0;
  if (!exists) refuse("It doesn't exist any more");
  await db().$transaction((tx) =>
    logAction(tx, { adminId, kind, targetId: id, action: "FLAG", reason }),
  );
}

/** Owners: mark a helper's flag as dealt with. */
export async function resolveFlag(adminId: string, flagId: string, noteText: string) {
  const reason = cleanReason(noteText);
  const flagged =
    (await db().adminAction.findUnique({ where: { id: flagId } })) ?? refuse("That flag is gone");
  if (flagged.action !== "FLAG") refuse("That isn't a flag");
  if (flagged.resolvedAt) refuse("Already dealt with");
  await db().$transaction(async (tx) => {
    await tx.adminAction.update({ where: { id: flagId }, data: { resolvedAt: new Date() } });
    await logAction(tx, {
      adminId,
      kind: flagged.kind as AdminKind,
      targetId: flagged.targetId,
      action: "RESOLVE_FLAG",
      reason,
    });
  });
}

/** Owners: see a player's whole email, for helping them. Always logged. */
export async function revealEmail(adminId: string, userId: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  const user =
    (await db().user.findUnique({ where: { id: userId }, select: { email: true } })) ??
    refuse("That account is gone");
  await db().$transaction((tx) =>
    logAction(tx, { adminId, kind: "player", targetId: userId, action: "REVEAL_EMAIL", reason }),
  );
  return user.email;
}

// ── Reading the log ───────────────────────────────────────────────────────────────────────────

export type LogEntry = {
  id: string;
  action: string;
  reason: string;
  by: string;
  at: Date;
  changes: string[];
  open: boolean;
};

const ACTION_LABEL: Record<string, string> = {
  HIDE: "Hid it",
  SHOW: "Put it back",
  EDIT: "Edited",
  RENEW: "Checked it's open",
  FLAG: "Flagged for an admin",
  RESOLVE_FLAG: "Dealt with a flag",
  REVEAL_EMAIL: "Looked at the email",
  DELETE: "Deleted (30 days to undo)",
  RESTORE: "Restored",
  DELETE_FOREVER: "Deleted for good",
  ADJUST: "Changed points or gems",
  STAMP_ON: "Gave the host stamp",
  STAMP_OFF: "Took the host stamp",
  HELPER_ON: "Made them a Helper",
  HELPER_OFF: "Turned Helper off",
  SIGN_OUT: "Signed them out everywhere",
  SUSPEND: "Suspended",
  LIFT: "Lifted the suspension",
  ACCOUNT_DELETE: "Deleted their account (30 days to restore)",
  RESTORE_ACCOUNT: "Restored the account",
};

const describe = (changes: unknown): string[] =>
  changes && typeof changes === "object"
    ? Object.entries(changes as Record<string, [unknown, unknown]>).map(
        ([field, [before, after]]) => `${field}: ${before ?? "—"} → ${after ?? "—"}`,
      )
    : [];

const byName = {
  admin: { select: { username: true, profile: { select: { playerName: true } } } },
} as const;

function entry(a: Prisma.AdminActionGetPayload<{ include: typeof byName }>): LogEntry {
  return {
    id: a.id,
    action: ACTION_LABEL[a.action] ?? a.action,
    reason: a.reason,
    by: a.admin
      ? (a.admin.profile?.playerName ?? a.admin.username)
      : a.adminId
        ? "A former admin"
        : a.action === "ACCOUNT_DELETE"
          ? "They did, in Settings"
          : "The daily clean-up",
    at: a.createdAt,
    changes: describe(a.changes),
    open: a.action === "FLAG" && !a.resolvedAt,
  };
}

/** Everything done to one thing, newest first. */
export async function logFor(kind: AdminKind, id: string, take = 30): Promise<LogEntry[]> {
  const rows = await db().adminAction.findMany({
    where: { kind, targetId: id },
    include: byName,
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map(entry);
}

/** The latest admin actions on anything, newest first, with where they point. */
export async function latestActions(take = 15) {
  const rows = await db().adminAction.findMany({
    include: byName,
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map((a) => ({
    ...entry(a),
    what: a.kind,
    path: adminPath(a.kind as AdminKind, a.targetId),
  }));
}

/** Flags no owner has dealt with yet, oldest first, with where they point. */
export async function openFlags() {
  const rows = await db().adminAction.findMany({
    where: { action: "FLAG", resolvedAt: null },
    include: byName,
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  return rows.map((a) => ({ ...entry(a), path: adminPath(a.kind as AdminKind, a.targetId) }));
}
