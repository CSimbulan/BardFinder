import type { Tx } from "./client";

/**
 * Lock the player's profile row until the transaction ends, and return it. Anything that spends
 * or earns points, or changes what they wear, takes this lock first, so two requests at once
 * can't both read the same balance and both spend it.
 */
export async function lockProfile(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT "userId" FROM "Profile" WHERE "userId" = ${userId} FOR UPDATE`;
  return tx.profile.findUnique({ where: { userId } });
}
