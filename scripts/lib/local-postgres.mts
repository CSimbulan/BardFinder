// A throwaway PostgreSQL that runs from npm (embedded-postgres), for `npm run dev:local`, the API
// tests and the end-to-end tests. Its data lives in a temporary folder and is deleted when it
// stops, so nothing here ever touches the real (Neon) database.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const USER = "postgres";
const PASSWORD = "local-only";

/** A free TCP port on this machine. */
export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

export type LocalPostgres = {
  /** Connection URL for one database on this server. */
  url(database: string): string;
  /** Create a database, optionally as a copy of `template`. */
  createDatabase(name: string, template?: string): Promise<void>;
  stop(): Promise<void>;
};

export async function startLocalPostgres(
  options: { port?: number; quiet?: boolean } = {},
): Promise<LocalPostgres> {
  const port = options.port ?? (await freePort());
  const dir = mkdtempSync(join(tmpdir(), "bard-finder-pg-"));
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    user: USER,
    password: PASSWORD,
    port,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: options.quiet ? () => {} : (m) => console.log(`[postgres] ${String(m).trim()}`),
    onError: (m) => console.error(`[postgres] ${String(m).trim()}`),
  });
  await pg.initialise();
  await pg.start();

  const url = (database: string) =>
    `postgresql://${USER}:${PASSWORD}@127.0.0.1:${port}/${database}`;

  return {
    url,
    async createDatabase(name, template) {
      const client = pg.getPgClient();
      await client.connect();
      try {
        await client.query(`CREATE DATABASE "${name}"${template ? ` TEMPLATE "${template}"` : ""}`);
      } finally {
        await client.end();
      }
    },
    async stop() {
      await pg.stop();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Apply every migration in prisma/migrations to the database at `url`. */
export function migrate(url: string): Promise<void> {
  return runPrisma(["migrate", "deploy"], url);
}

/** Run the Prisma CLI against `url` (its DATABASE_URL wins over .env.local). */
export function runPrisma(args: string[], url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [join("node_modules", "prisma", "build", "index.js"), ...args],
      {
        stdio: "inherit",
        env: { ...process.env, DATABASE_URL: url },
      },
    );
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`prisma ${args.join(" ")} exited with ${code}`)),
    );
  });
}
