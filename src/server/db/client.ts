// The Prisma client, created on first use from DATABASE_URL and kept on globalThis (dev reloads
// and serverless instances reuse it). Framework-free, like the rest of src/server.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../../generated/prisma/client";

export type Db = PrismaClient;

const store = globalThis as { __bfPrisma?: { url: string; client: PrismaClient } };

/**
 * Neon's connection strings say sslmode=require. node-postgres already treats that as verify-full
 * (encrypted, with the server's certificate checked) but prints a warning that pg 9 will weaken
 * it; asking for verify-full keeps today's behaviour without the warning. Only the app's
 * connection changes: Prisma's migrate tool reads the string as written.
 */
export function withVerifiedSsl(url: string): string {
  return url.replace(/([?&]sslmode=)require(?=&|$)/, "$1verify-full");
}

/** The database client for DATABASE_URL (a new one if the URL changed, as in tests). */
export function db(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL isn't set");
  if (store.__bfPrisma?.url !== url) {
    void store.__bfPrisma?.client.$disconnect();
    store.__bfPrisma = {
      url,
      client: new PrismaClient({
        adapter: new PrismaPg({ connectionString: withVerifiedSsl(url) }),
      }),
    };
  }
  return store.__bfPrisma.client;
}

export async function disconnectDb() {
  await store.__bfPrisma?.client.$disconnect();
  store.__bfPrisma = undefined;
}

/** A transaction client (what `db().$transaction(async (tx) => …)` passes in). */
export type Tx = Prisma.TransactionClient;
