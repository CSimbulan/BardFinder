// For API tests: point the app at the test database, and empty every table before each test.
import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import { db, disconnectDb } from "../../src/server/db/client";
import { outbox } from "../../src/server/email";

export function withTestDatabase() {
  beforeAll(() => {
    process.env.DATABASE_URL = inject("databaseUrl");
  });

  beforeEach(async () => {
    const tables = await db().$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
    await db().$executeRawUnsafe(`TRUNCATE TABLE ${list} CASCADE`);
    outbox.length = 0;
  });

  afterAll(async () => {
    await disconnectDb();
  });
}
