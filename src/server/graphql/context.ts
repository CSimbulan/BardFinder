/** What every resolver gets. Relations are batched by the Pothos Prisma plugin. */
export type Context = {
  /** Signed-in user's id, or null for anonymous requests. */
  userId: string | null;
};

export function createContext(userId: string | null): Context {
  return { userId };
}
