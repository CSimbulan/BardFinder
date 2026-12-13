// Deleting venues, shows and band pages from the admin tools. "Delete" hides it straight away
// (the same switches the rest of the app already skips) and sets a timer: after DELETE_AFTER_DAYS
// the daily clean-up really deletes it, unless an admin restores it first. "Delete forever" does
// it now. Admins (owners) only; every step is logged and whoever ran it is told.

import type { Prisma } from "../../generated/prisma/client";
import type { AdminKind } from "../../lib/admin";
import { db } from "../db/client";
import { notify } from "../notify";
import { eraseAccount } from "../auth/accounts";
import { deleteVenue } from "../venues/removal";
import { AdminActionError, cleanReason, logAction } from "./actions";

type Tx = Prisma.TransactionClient;

/** Days between Delete and the real deletion. */
export const DELETE_AFTER_DAYS = 30;

const refuse = (message: string): never => {
  throw new AdminActionError(message);
};

const NOUN: Record<AdminKind, string> = {
  venue: "venue",
  show: "show",
  player: "account",
  band: "band page",
};

const dayName = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: "America/Toronto", dateStyle: "long" });

type Deletable = {
  name: string;
  runnerId: string | null;
  deleteAfter: Date | null;
  path: string;
};

async function load(tx: Tx, kind: AdminKind, id: string): Promise<Deletable | null> {
  if (kind === "venue") {
    const v = await tx.venue.findUnique({
      where: { id },
      select: { name: true, ownerId: true, deleteAfter: true },
    });
    return (
      v && { name: v.name, runnerId: v.ownerId, deleteAfter: v.deleteAfter, path: `/venue/${id}` }
    );
  }
  if (kind === "show") {
    const e = await tx.event.findUnique({
      where: { id },
      select: { title: true, createdById: true, deleteAfter: true },
    });
    return (
      e && {
        name: e.title,
        runnerId: e.createdById,
        deleteAfter: e.deleteAfter,
        path: `/event/${id}`,
      }
    );
  }
  if (kind === "band") {
    const a = await tx.artistProfile.findUnique({
      where: { id },
      select: { name: true, userId: true, deleteAfter: true },
    });
    return (
      a && { name: a.name, runnerId: a.userId, deleteAfter: a.deleteAfter, path: `/artists/${id}` }
    );
  }
  return null;
}

/** Delete: hide now, really delete after DELETE_AFTER_DAYS unless restored. */
export async function softDelete(adminId: string, kind: AdminKind, id: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  if (kind === "player") refuse("Accounts are deleted from their own Settings");
  const when = new Date(Date.now() + DELETE_AFTER_DAYS * 24 * 60 * 60 * 1000);
  await db().$transaction(async (tx) => {
    const thing = (await load(tx, kind, id)) ?? refuse("It doesn't exist any more");
    if (thing.deleteAfter) refuse("It's already waiting to be deleted");
    let changes: Record<string, [unknown, unknown]> = { deleteAfter: [null, dayName(when)] };
    if (kind === "venue") {
      const before = await tx.venue.findUniqueOrThrow({ where: { id }, select: { hidden: true } });
      await tx.venue.update({ where: { id }, data: { hidden: true, deleteAfter: when } });
      changes = { ...changes, hidden: [before.hidden, true] };
    } else if (kind === "band") {
      const before = await tx.artistProfile.findUniqueOrThrow({
        where: { id },
        select: { hidden: true },
      });
      await tx.artistProfile.update({ where: { id }, data: { hidden: true, deleteAfter: when } });
      changes = { ...changes, hidden: [before.hidden, true] };
    } else {
      const before = await tx.event.findUniqueOrThrow({ where: { id }, select: { status: true } });
      await tx.event.update({ where: { id }, data: { status: "HIDDEN", deleteAfter: when } });
      changes = { ...changes, status: [before.status, "HIDDEN"] };
    }
    await logAction(tx, { adminId, kind, targetId: id, action: "DELETE", reason, changes });
    if (thing.runnerId && thing.runnerId !== adminId) {
      await notify(
        [thing.runnerId],
        {
          kind: "ADMIN_CHANGE",
          title: `BardFinder removed your ${NOUN[kind]}`,
          body: `“${thing.name}” is hidden and will be deleted on ${dayName(when)}. Reason: ${reason} If you think this is a mistake, tell us from Help in the menu before then.`,
          link: null,
        },
        { tx },
      );
    }
  });
  return when;
}

/** Restore: stop the timer and put it back as it was before Delete. */
export async function restore(adminId: string, kind: AdminKind, id: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  await db().$transaction(async (tx) => {
    const thing = (await load(tx, kind, id)) ?? refuse("It's already gone for good");
    const deleteAfter = thing.deleteAfter ?? refuse("It isn't waiting to be deleted");
    const last = await tx.adminAction.findFirst({
      where: { kind, targetId: id, action: "DELETE" },
      orderBy: { createdAt: "desc" },
      select: { changes: true },
    });
    const was = (last?.changes ?? {}) as { hidden?: [boolean, boolean]; status?: [string, string] };
    let changes: Record<string, [unknown, unknown]> = {
      deleteAfter: [dayName(deleteAfter), null],
    };
    if (kind === "venue" || kind === "band") {
      const hidden = was.hidden?.[0] ?? false;
      if (kind === "venue") {
        await tx.venue.update({ where: { id }, data: { hidden, deleteAfter: null } });
      } else {
        await tx.artistProfile.update({ where: { id }, data: { hidden, deleteAfter: null } });
      }
      changes = { ...changes, hidden: [true, hidden] };
    } else {
      const before = was.status?.[0];
      const status =
        before === "PENDING" || before === "CANCELLED" || before === "HIDDEN" ? before : "ACTIVE";
      await tx.event.update({ where: { id }, data: { status, deleteAfter: null } });
      changes = { ...changes, status: ["HIDDEN", status] };
    }
    await logAction(tx, { adminId, kind, targetId: id, action: "RESTORE", reason, changes });
    if (thing.runnerId && thing.runnerId !== adminId) {
      await notify(
        [thing.runnerId],
        {
          kind: "ADMIN_CHANGE",
          title: `Your ${NOUN[kind]} is back`,
          body: `“${thing.name}” won't be deleted. Reason: ${reason}`,
          link: thing.path,
        },
        { tx },
      );
    }
  });
}

/**
 * Really delete it. Venues added by players go; venues from a sync (which the next sync would
 * bring back) stay hidden with nobody running them. Returns false for those.
 */
async function destroy(tx: Tx, kind: AdminKind, id: string): Promise<boolean> {
  if (kind === "venue") {
    const gone = await deleteVenue(tx, id);
    if (!gone) await tx.venue.update({ where: { id }, data: { deleteAfter: null } });
    return gone;
  }
  if (kind === "show") {
    await tx.event.delete({ where: { id } });
    return true;
  }
  if (kind === "band") {
    await tx.artistProfile.delete({ where: { id } });
    return true;
  }
  return false;
}

/** Delete forever, now. */
export async function deleteForever(
  adminId: string,
  kind: AdminKind,
  id: string,
  reasonText: string,
) {
  const reason = cleanReason(reasonText);
  if (kind === "player") refuse("Accounts are deleted from their own Settings");
  return db().$transaction(async (tx) => {
    const thing = (await load(tx, kind, id)) ?? refuse("It's already gone");
    // Told first, while we still know who ran it; the notice links nowhere.
    if (thing.runnerId && thing.runnerId !== adminId) {
      await notify(
        [thing.runnerId],
        {
          kind: "ADMIN_CHANGE",
          title: `BardFinder deleted your ${NOUN[kind]}`,
          body: `“${thing.name}” has been deleted. Reason: ${reason}`,
          link: null,
        },
        { tx },
      );
    }
    const gone = await destroy(tx, kind, id);
    await logAction(tx, {
      adminId,
      kind,
      targetId: id,
      action: "DELETE_FOREVER",
      reason: gone ? reason : `${reason} (kept hidden: a sync would bring it back)`,
      changes: { name: [thing.name, null] },
    });
    return gone;
  });
}

/**
 * The daily clean-up: really delete everything whose 30 days are up (admin deletions, and
 * accounts their owners deleted). Returns how many.
 */
export async function purgeExpired(now = new Date()) {
  const due = { deleteAfter: { lte: now } };
  const [venues, shows, bands] = await Promise.all([
    db().venue.findMany({ where: due, select: { id: true, name: true } }),
    db().event.findMany({ where: due, select: { id: true, title: true } }),
    db().artistProfile.findMany({ where: due, select: { id: true, name: true } }),
  ]);
  const items: [AdminKind, string, string][] = [
    ...shows.map((e) => ["show", e.id, e.title] as [AdminKind, string, string]),
    ...bands.map((a) => ["band", a.id, a.name] as [AdminKind, string, string]),
    ...venues.map((v) => ["venue", v.id, v.name] as [AdminKind, string, string]),
  ];
  let deleted = 0;
  for (const [kind, id, name] of items) {
    try {
      await db().$transaction(async (tx) => {
        await destroy(tx, kind, id);
        await tx.adminAction.create({
          data: {
            adminId: null,
            kind,
            targetId: id,
            action: "DELETE_FOREVER",
            reason: `${DELETE_AFTER_DAYS} days passed`,
            changes: { name: [name, null] },
          },
        });
      });
      deleted++;
    } catch (err) {
      // One that fails (say, deleted by hand meanwhile) mustn't stop the rest.
      console.error(`[cleanup] couldn't delete ${kind} ${id}`, err);
    }
  }
  // Accounts their owners deleted 30 days ago and didn't come back to.
  const accounts = await db().user.findMany({
    where: due,
    select: { id: true },
  });
  for (const a of accounts) {
    try {
      await eraseAccount(a.id);
      deleted++;
    } catch (err) {
      console.error(`[cleanup] couldn't delete account ${a.id}`, err);
    }
  }
  return deleted;
}
