import { redirect } from "next/navigation";
import { signInPath } from "../../lib/return-path";
import { db } from "../db/client";
import { auth } from "./config";

export type SignedInUser = {
  id: string;
  email: string;
  isAdmin: boolean;
  /** Whether their email is confirmed (false shows the confirm-your-email banner). */
  verified: boolean;
};

/**
 * For server components: the signed-in user, or null. Reads the database, so a deleted account
 * counts as signed out.
 */
export async function currentUser(): Promise<SignedInUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, role: true },
  });
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    isAdmin: user.role === "ADMIN",
    verified: session.user.verified,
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
