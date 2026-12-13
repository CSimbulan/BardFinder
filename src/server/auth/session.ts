import { redirect } from "next/navigation";
import { signInPath } from "../../lib/return-path";
import { db } from "../db/client";
import { auth } from "./config";

export type SignedInUser = {
  id: string;
  email: string;
  isAdmin: boolean;
  /** A helper: may open the admin tools (search, look, flag, hide). Never counts as an admin. */
  isHelper: boolean;
  /** Whether their email is confirmed (false shows the confirm-your-email banner). */
  verified: boolean;
  /** Whether they've made their character (every new account does that first, at /character). */
  characterCreated: boolean;
};

/** How often a visit updates User.lastActiveAt. */
const ACTIVE_EVERY_MS = 60 * 60 * 1000;

/**
 * For server components: the signed-in user, or null. Reads the database, so a deleted account
 * counts as signed out.
 */
export async function currentUser(): Promise<SignedInUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      role: true,
      lastActiveAt: true,
      profile: { select: { characterCreated: true } },
    },
  });
  if (!user) return null;
  // When they last used the app, for the admins' activity ticker: at most one write an hour.
  if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > ACTIVE_EVERY_MS) {
    void db()
      .user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } })
      .catch(() => {});
  }
  return {
    id: user.id,
    email: user.email,
    isAdmin: user.role === "ADMIN",
    isHelper: user.role === "HELPER",
    verified: session.user.verified,
    characterCreated: user.profile?.characterCreated ?? false,
  };
}

/**
 * For server components: the signed-in user, or a redirect to /signin. `from` is the page's own
 * path: Sign In comes back to it afterwards.
 */
export async function requireUser(from?: string): Promise<SignedInUser> {
  const user = await currentUser();
  if (!user) redirect(signInPath(from));
  return user;
}

/**
 * For the app's pages: the signed-in user, who has made their character. Signed out goes to
 * /signin (coming back to `from` afterwards); no character yet goes to /character first.
 */
export async function requirePlayer(from?: string): Promise<SignedInUser> {
  const user = await requireUser(from);
  if (!user.characterCreated) redirect("/character");
  return user;
}
