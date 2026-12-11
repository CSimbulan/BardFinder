// Runs once before the tests (Playwright's globalSetup, after the dev server is up): opens each
// page once so the dev server compiles it now, one at a time, instead of several test workers
// waiting on the same first compile and timing out.
import type { FullConfig } from "@playwright/test";

const PAGES = [
  "/",
  "/signin",
  "/signup",
  "/character",
  "/profile",
  "/settings",
  "/store",
  "/discover",
  "/calendar",
  "/my-events",
  "/create-event",
  "/friends",
  "/profile/artist",
  "/search",
  "/manifest.webmanifest",
  "/app-icon/192",
  // Pages with an id in the address: any id compiles them.
  "/friends/warm-up",
  "/artists/warm-up",
  "/event/e1/lineup",
  "/event/e1/edit",
  "/venue/v1",
  "/venue/v1/qr",
  "/event/e1",
  "/artist/The%20Beaches",
  "/edit-character",
  "/stats",
  "/add-venue",
  "/admin",
  "/venue/v1/dashboard",
  "/forgot-password",
];

export default async function warmUp(config: FullConfig) {
  const base = config.projects[0]!.use.baseURL!;
  const started = Date.now();
  for (const path of PAGES) {
    // Any answer will do (signed out, most pages redirect); the compile is what matters.
    await fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(120_000) })
      .then((res) => res.arrayBuffer())
      .catch(() => {});
  }
  console.log(`Warmed up ${PAGES.length} pages in ${Math.round((Date.now() - started) / 1000)} s.`);
}
