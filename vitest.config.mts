import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts", "test/**/*.test.ts", "scripts/**/*.test.{ts,mts}"],
    environment: "node",
    // Process Pothos with Vite so it shares our copy of graphql (otherwise it loads the CJS build
    // while our code loads the ESM build, and graphql rejects types from "another realm").
    server: { deps: { inline: [/@pothos\//] } },
    // API tests start a throwaway Postgres (test/setup/postgres.ts) and apply the migrations.
    globalSetup: ["test/setup/postgres.ts"],
    hookTimeout: 120_000,
    // Test files share one database, so they run one at a time.
    fileParallelism: false,
  },
});
