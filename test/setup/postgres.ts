// Vitest global setup: one throwaway Postgres for the whole run, with the migrations applied.
// Tests get its address with inject("databaseUrl") (see test/helpers/db.ts). Never Neon.
import type { TestProject } from "vitest/node";
import {
  migrate,
  startLocalPostgres,
  type LocalPostgres,
} from "../../scripts/lib/local-postgres.mts";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

let pg: LocalPostgres | undefined;

export default async function setup(project: TestProject) {
  pg = await startLocalPostgres({ quiet: true });
  await pg.createDatabase("bardfinder_test");
  const url = pg.url("bardfinder_test");
  await migrate(url);
  project.provide("databaseUrl", url);
  return async () => {
    await pg?.stop();
  };
}
