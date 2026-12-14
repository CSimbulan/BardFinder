// Inbox notices: a Notification row per player, and optionally an email to those with a
// confirmed address. Framework-free, like the rest of src/server.

import type { Prisma } from "../generated/prisma/client";
import { db } from "./db/client";
import { noticeEmailMessage, sendEmail } from "./email";
import { configuredSiteUrl } from "./env";

/** What a notice is about. */
export type NoticeKind =
  | "EVENT_CHANGED"
  | "EVENT_CANCELLED"
  | "EVENT_ON_HOLD"
  | "VENUE_MANAGER"
  | "BAND"
  | "SHOW_REQUEST"
  | "SHOW_ACCEPTED"
  | "SHOW_DECLINED"
  | "LINEUP"
  | "SLOT_APPLICATION"
  | "ADMIN_REVIEW"
  | "VENUE_REVIEW"
  | "PLAY_REQUEST"
  | "FRIEND"
  | "SUPPORT"
  | "ACCOUNT_DELETED"
  | "FOLLOWED_BAND"
  | "SHOW_REMINDER"
  | "ADMIN_CHANGE"
  | "LEVEL_UP";

export type Notice = { kind: NoticeKind; title: string; body: string; link?: string | null };

type Tx = Prisma.TransactionClient;

/**
 * Put a notice in each player's Inbox (inside `tx` when given, so it's saved with the change it
 * describes). With `email`, also emails players with a confirmed address; sending happens in the
 * background and a failure is logged, never thrown: the change has already been made.
 */
export async function notify(
  userIds: string[],
  notice: Notice,
  options: { email?: boolean; tx?: Tx } = {},
): Promise<void> {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  await (options.tx ?? db()).notification.createMany({
    data: ids.map((userId) => ({
      userId,
      kind: notice.kind,
      title: notice.title,
      body: notice.body,
      link: notice.link ?? null,
    })),
  });
  if (options.email) void emailNotice(ids, notice);
}

/** Emails the notice; resolves when every email has been tried. Exported for tests. */
export async function emailNotice(userIds: string[], notice: Notice): Promise<void> {
  try {
    const users = await db().user.findMany({
      where: { id: { in: userIds }, emailVerifiedAt: { not: null } },
      select: { email: true },
    });
    const site = configuredSiteUrl() ?? "http://localhost:3000";
    const url = `${site}${notice.link ?? "/inbox"}`;
    await Promise.all(
      users.map((u) =>
        sendEmail(noticeEmailMessage(u.email, notice.title, notice.body, url)).catch((err) =>
          console.error(`[notify] couldn't email a notice: ${String(err)}`),
        ),
      ),
    );
  } catch (err) {
    console.error(`[notify] couldn't email a notice: ${String(err)}`);
  }
}

/** Every admin's id, for notices only admins act on. */
export async function adminIds(tx?: Tx): Promise<string[]> {
  const admins = await (tx ?? db()).user.findMany({
    where: { role: "ADMIN" },
    select: { id: true },
  });
  return admins.map((a) => a.id);
}

/** Put a notice in every admin's Inbox. */
export async function notifyAdmins(notice: Notice, options: { email?: boolean; tx?: Tx } = {}) {
  await notify(await adminIds(options.tx), notice, options);
}

/** Put a level-up in the player's Inbox, saved with the check-in or quest that earned it. */
export async function notifyLevelUp(userId: string, level: number, coins: number, tx?: Tx) {
  await notify(
    [userId],
    {
      kind: "LEVEL_UP",
      title: `You reached level ${level}!`,
      // In words: players see coins as gems, and an emoji here can't be saved in every database.
      body: `You earned ${coins === 1 ? "1 gem" : `${coins} gems`} to spend in the store.`,
      link: "/profile",
    },
    { tx },
  );
}
