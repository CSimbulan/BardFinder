// Admin tools for player accounts: points and gems, the Approved Host stamp, Helper on or off,
// sign out everywhere, and suspend. Admins (owners) only; never on another admin. Every one asks
// why, is logged, and tells the player (suspensions by email too, since they can't sign in).

import { db } from "../db/client";
import { notify } from "../notify";
import { AdminActionError, cleanReason, logAction } from "./actions";

const refuse = (message: string): never => {
  throw new AdminActionError(message);
};

/** The biggest single change to points or gems. */
export const MAX_ADJUST = 10_000;
/** Longest suspension with an end date; longer means "until lifted". */
export const MAX_SUSPEND_DAYS = 365;
/** What "until lifted" is stored as. */
const FOREVER = new Date("9999-12-31T00:00:00Z");

const dayName = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: "America/Toronto", dateStyle: "long" });

/** The player, refusing admins and yourself. */
async function target(adminId: string, userId: string) {
  if (userId === adminId) refuse("You can't do that to your own account");
  const user =
    (await db().user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        suspendedUntil: true,
        profile: { select: { points: true, coins: true, approvedHostAt: true } },
      },
    })) ?? refuse("That account is gone");
  if (user.role === "ADMIN") refuse("Admins can't be changed here");
  return user;
}

/** Add (or with a negative amount, take away) points or gems. Never below zero. */
export async function adjustBalance(
  adminId: string,
  userId: string,
  currency: "POINTS" | "COINS",
  amount: number,
  reasonText: string,
) {
  const reason = cleanReason(reasonText);
  if (!Number.isInteger(amount) || amount === 0) refuse("Enter a whole number that isn't 0");
  if (Math.abs(amount) > MAX_ADJUST) refuse(`At most ${MAX_ADJUST.toLocaleString()} at a time`);
  const user = await target(adminId, userId);
  const field = currency === "POINTS" ? "points" : "coins";
  const before = user.profile?.[field] ?? refuse("They haven't set up a profile yet");
  const after = before + amount;
  if (after < 0) refuse(`They only have ${before}`);
  const noun = currency === "POINTS" ? "points" : "gems";
  await db().$transaction(async (tx) => {
    await tx.profile.update({ where: { userId }, data: { [field]: after } });
    await tx.pointEntry.create({ data: { userId, amount, currency, reason: "ADMIN" } });
    await logAction(tx, {
      adminId,
      kind: "player",
      targetId: userId,
      action: "ADJUST",
      reason,
      changes: { [noun]: [before, after] },
    });
    await notify(
      [userId],
      {
        kind: "ADMIN_CHANGE",
        title:
          amount > 0
            ? `BardFinder gave you ${amount} ${noun}`
            : `BardFinder took ${-amount} ${noun}`,
        body: `Reason: ${reason}`,
        link: "/profile",
      },
      { tx },
    );
  });
  return after;
}

/** Give or take away the Approved Host stamp. */
export async function setHostStamp(
  adminId: string,
  userId: string,
  on: boolean,
  reasonText: string,
) {
  const reason = cleanReason(reasonText);
  const user = await target(adminId, userId);
  const had = !!user.profile?.approvedHostAt;
  if (!user.profile) refuse("They haven't set up a profile yet");
  if (had === on) refuse(on ? "They already have it" : "They don't have it");
  await db().$transaction(async (tx) => {
    await tx.profile.update({
      where: { userId },
      data: { approvedHostAt: on ? new Date() : null },
    });
    await logAction(tx, {
      adminId,
      kind: "player",
      targetId: userId,
      action: on ? "STAMP_ON" : "STAMP_OFF",
      reason,
      changes: { hostStamp: [had, on] },
    });
    await notify(
      [userId],
      {
        kind: "ADMIN_CHANGE",
        title: on ? "You're an Approved Host" : "Your Approved Host stamp was taken away",
        body: `Reason: ${reason}`,
        link: "/achievements",
      },
      { tx },
    );
  });
}

/** Make them a Helper, or turn Helper off (back to a regular player). */
export async function setHelper(adminId: string, userId: string, on: boolean, reasonText: string) {
  const reason = cleanReason(reasonText);
  const user = await target(adminId, userId);
  const was = user.role === "HELPER";
  if (was === on) refuse(on ? "They're already a Helper" : "They aren't a Helper");
  const role = on ? "HELPER" : "USER";
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { role } });
    await logAction(tx, {
      adminId,
      kind: "player",
      targetId: userId,
      action: on ? "HELPER_ON" : "HELPER_OFF",
      reason,
      changes: { role: [user.role, role] },
    });
    await notify(
      [userId],
      {
        kind: "ADMIN_CHANGE",
        title: on ? "You're a BardFinder Helper" : "Your Helper access has ended",
        body: on ? "You'll find the Helper tools under Admin in the menu." : `Reason: ${reason}`,
        link: on ? "/admin" : null,
      },
      { tx },
    );
  });
}

/** End every session they have (they sign in again). */
export async function signOutEverywhere(adminId: string, userId: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  await target(adminId, userId);
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });
    await logAction(tx, { adminId, kind: "player", targetId: userId, action: "SIGN_OUT", reason });
  });
}

/**
 * Suspend: signs them out and stops them signing in until `days` from now, or until lifted when
 * `days` is null. They're emailed why. Their shows and venues stay as they are; hide or delete
 * those separately if needed.
 */
export async function suspend(
  adminId: string,
  userId: string,
  days: number | null,
  reasonText: string,
) {
  const reason = cleanReason(reasonText);
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > MAX_SUSPEND_DAYS)) {
    refuse(`Pick 1 to ${MAX_SUSPEND_DAYS} days, or until lifted`);
  }
  const user = await target(adminId, userId);
  if (user.suspendedUntil && user.suspendedUntil > new Date()) refuse("They're already suspended");
  const until = days === null ? FOREVER : new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const shown = days === null ? "until we lift it" : `until ${dayName(until)}`;
  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        suspendedUntil: until,
        suspendReason: reason,
        sessionVersion: { increment: 1 },
        // A suspended Helper stops being one.
        ...(user.role === "HELPER" ? { role: "USER" as const } : {}),
      },
    });
    await logAction(tx, {
      adminId,
      kind: "player",
      targetId: userId,
      action: "SUSPEND",
      reason,
      changes: { suspended: ["no", shown] },
    });
  });
  await notify(
    [userId],
    {
      kind: "ADMIN_CHANGE",
      title: "Your BardFinder account is suspended",
      body: `You can't sign in ${shown}. Reason: ${reason} If you think this is a mistake, reply to this email.`,
      link: null,
    },
    { email: true },
  );
  return until;
}

/** Lift a suspension now. */
export async function lift(adminId: string, userId: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  const user = await target(adminId, userId);
  if (!user.suspendedUntil || user.suspendedUntil <= new Date()) refuse("They aren't suspended");
  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { suspendedUntil: null, suspendReason: null },
    });
    await logAction(tx, {
      adminId,
      kind: "player",
      targetId: userId,
      action: "LIFT",
      reason,
      changes: { suspended: ["yes", "no"] },
    });
  });
  await notify(
    [userId],
    {
      kind: "ADMIN_CHANGE",
      title: "Your BardFinder account is back",
      body: `You can sign in again. Reason: ${reason}`,
      link: "/",
    },
    { email: true },
  );
}

/**
 * Restore an account its owner deleted (they emailed us within the 30 days): they can sign in
 * again, friends see them again, and a band page taken down by the deletion comes back. Venues
 * they handed over stay handed over; give them back from the venue's admin page if asked.
 */
export async function restoreAccount(adminId: string, userId: string, reasonText: string) {
  const reason = cleanReason(reasonText);
  await target(adminId, userId);
  const left =
    (await db().user.findUniqueOrThrow({ where: { id: userId }, select: { deleteAfter: true } }))
      .deleteAfter ?? refuse("They haven't deleted their account");
  const deletion = await db().adminAction.findFirst({
    where: { kind: "player", targetId: userId, action: "ACCOUNT_DELETE" },
    orderBy: { createdAt: "desc" },
    select: { changes: true },
  });
  const bandWasHidden =
    (deletion?.changes as { bandHidden?: [boolean, boolean] } | null)?.bandHidden?.[1] === true;
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { deleteAfter: null } });
    if (bandWasHidden) {
      await tx.artistProfile.updateMany({ where: { userId }, data: { hidden: false } });
    }
    await logAction(tx, {
      adminId,
      kind: "player",
      targetId: userId,
      action: "RESTORE_ACCOUNT",
      reason,
      changes: {
        deleting: [dayName(left), null],
        ...(bandWasHidden ? { bandPage: ["hidden", "back"] } : {}),
      },
    });
  });
  await notify(
    [userId],
    {
      kind: "ADMIN_CHANGE",
      title: "Your BardFinder account is back",
      body: "We restored your account, so you can sign in again. If you ran a venue, ask us from Help to have it back.",
      link: "/",
    },
    { email: true },
  );
}

/** For the sign-in page: why this account can't sign in, or null. Only after a right password. */
export function suspensionMessage(user: {
  suspendedUntil: Date | null;
  suspendReason: string | null;
}) {
  if (!user.suspendedUntil || user.suspendedUntil <= new Date()) return null;
  const until =
    user.suspendedUntil >= FOREVER ? "until we lift it" : `until ${dayName(user.suspendedUntil)}`;
  return `This account is suspended ${until}. Reason: ${user.suspendReason ?? "not given"}. If you think this is a mistake, contact us from the Help page.`;
}

export const isSuspended = (user: { suspendedUntil: Date | null }) =>
  !!user.suspendedUntil && user.suspendedUntil > new Date();
