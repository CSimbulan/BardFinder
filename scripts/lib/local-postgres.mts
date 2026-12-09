// A throwaway PostgreSQL that runs from npm (embedded-postgres), for `npm run dev:local`, the API
// tests and the end-to-end tests. Its data lives in a temporary folder and is deleted when it
// stops, so nothing here ever touches the real (Neon) database.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const USER = "postgres";
const PASSWORD = "local-only";
const DIR_PREFIX = "bard-finder-pg-";

/**
 * Delete a stopped server's data folder. On Windows its worker processes can hold the folder for
 * a few seconds after the server is killed, so keep trying for up to 10 seconds; if it's still
 * locked, leave it for removeStaleDirs on a later run rather than fail.
 */
async function removeDir(dir: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (!["EBUSY", "EPERM", "ENOTEMPTY"].includes(code ?? "")) throw err;
      if (attempt === 40) {
        console.warn(`Couldn't delete ${dir} yet (${code}); a later run will.`);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

/** Whether the process with this id is running. */
function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Delete data folders left by earlier runs that were force-stopped (closing the terminal, taskkill),
 * which skips the clean-up in stop(). A folder is left alone while its Postgres runs, and for its
 * first 10 minutes, as another run may still be setting it up.
 */
function removeStaleDirs() {
  const tooNew = Date.now() - 10 * 60 * 1000;
  for (const name of readdirSync(tmpdir())) {
    if (!name.startsWith(DIR_PREFIX)) continue;
    const dir = join(tmpdir(), name);
    try {
      if (statSync(dir).mtimeMs > tooNew) continue;
      const pidFile = join(dir, "postmaster.pid");
      if (existsSync(pidFile)) {
        const pid = Number(readFileSync(pidFile, "utf8").split(/\r?\n/)[0]);
        if (pid > 0 && isRunning(pid)) continue;
      }
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // In use or already gone: try again next time.
    }
  }
}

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
  removeStaleDirs();
  const port = options.port ?? (await freePort());
  const dir = mkdtempSync(join(tmpdir(), DIR_PREFIX));
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    user: USER,
    password: PASSWORD,
    port,
    // stop() deletes the folder itself: the library's own delete (persistent: false) runs while
    // Windows still holds the files of the Postgres it has just killed, and crashes with EBUSY.
    persistent: true,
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
      await removeDir(dir);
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
