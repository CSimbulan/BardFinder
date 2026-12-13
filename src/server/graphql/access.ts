// Who may do what: admins, and players with a confirmed email and a character. Shared by the
// GraphQL modules. Framework-free, like the rest of src/server.

import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { lockProfile } from "../db/locks";
import { type StaffLevel, staffLevel } from "../admin/actions";
import type { Context } from "./context";
import { badInput, forbidden, notFound, requireUserId } from "./errors";

type Tx = Prisma.TransactionClient;

/** Whether the signed-in user is an admin, looked up once per request. */
const adminChecks = new WeakMap<Context, Promise<boolean>>();
export function isAdmin(ctx: Context): Promise<boolean> {
  if (!ctx.userId) return Promise.resolve(false);
  let check = adminChecks.get(ctx);
  if (!check) {
    const userId = ctx.userId;
    check = db()
      .user.findUnique({ where: { id: userId }, select: { role: true } })
      .then((user) => user?.role === "ADMIN");
    adminChecks.set(ctx, check);
  }
  return check;
}

export async function requireAdmin(ctx: Context): Promise<string> {
  const userId = requireUserId(ctx);
  if (!(await isAdmin(ctx))) throw forbidden("Admins only");
  return userId;
}

/** Admins (OWNER) and helpers (HELPER): the admin tools. Helpers never count as admins. */
export async function requireStaff(ctx: Context): Promise<{ userId: string; level: StaffLevel }> {
  const userId = requireUserId(ctx);
  const level = await staffLevel(userId);
  if (!level) throw forbidden("Admins only");
  return { userId, level };
}

/**
 * Runs `work` for a player with a confirmed email and a character, one request at a time per
 * player (so parallel requests can't get past the daily limits).
 */
export async function asPlayer<T>(userId: string, action: string, work: (tx: Tx) => Promise<T>) {
  const user = await db().user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true },
  });
  if (!user) throw notFound("Account");
  if (!user.emailVerifiedAt) throw badInput(`Confirm your email to ${action}`);
  return db().$transaction(async (tx) => {
    // Every account has a profile from sign-in; the character is what's needed.
    if (!(await lockProfile(tx, userId))?.characterCreated) {
      throw badInput("Make your character first");
    }
    return work(tx);
  });
}

export const limitMessage = (max: number, what: string) =>
  `You can ${what} ${max} times a day. Try again tomorrow.`;
