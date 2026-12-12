import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  // On CI: fail if a test.only was left in, and keep an HTML report to download when a test fails.
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // The dev server compiles each page the first time it's opened, which is slow on GitHub's
  // machines (and locally while several workers compile at once), so waits get longer there.
  expect: { timeout: process.env.CI ? 20_000 : 10_000 },
  // One dev server answers every worker: more than 4 at once (half of a 12-thread machine) slowed
  // it past those waits. CI's runners get 2 by default.
  workers: process.env.CI ? undefined : 4,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  // Compiles each page once before the tests start (e2e/warm-up.ts).
  globalSetup: "./e2e/warm-up.ts",
  // Firefox runs on CI only: Playwright's Firefox build doesn't start on the Windows dev machine.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ...(process.env.CI
      ? [
          {
            name: "firefox",
            use: {
              ...devices["Desktop Firefox"],
              // CI's headless Firefox turns WebGL off without a GPU; the map needs it (software is fine).
              launchOptions: {
                firefoxUserPrefs: { "webgl.force-enabled": true, "webgl.disabled": false },
              },
            },
          },
        ]
      : []),
  ],
  // Starts Next.js against a throwaway local Postgres with dev login on and email to the log.
  webServer: {
    command: "npm run dev:local",
    // PLACES_SEARCH off: the address box doesn't ask OpenStreetMap's search during tests.
    env: { PORT: String(PORT), PLACES_SEARCH: "off" },
    url: `http://localhost:${PORT}/api/health`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
