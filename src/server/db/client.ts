// The Prisma client, created on first use from DATABASE_URL and kept on globalThis (dev reloads
// and serverless instances reuse it). Framework-free, like the rest of src/server.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../../generated/prisma/client";

export type Db = PrismaClient;

const store = globalThis as { __bfPrisma?: { url: string; client: PrismaClient } };

/** The database client for DATABASE_URL (a new one if the URL changed, as in tests). */
export function db(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL isn't set");
  if (store.__bfPrisma?.url !== url) {
    void store.__bfPrisma?.client.$disconnect();
    store.__bfPrisma = {
      url,
      client: new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) }),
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
