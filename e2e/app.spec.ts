import { expect, test } from "@playwright/test";
import { devSignIn, openSettings } from "./helpers";

// Search, the app section of Settings (install and the tutorial again), and what happens offline.

test("search finds venues, shows and artists, by name or genre", async ({ page }) => {
  await devSignIn(page);
  // From the map's 🔍 button.
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/search$/);
  const box = page.getByRole("searchbox", { name: "Search venues, shows and artists" });
  await expect(box).toBeFocused();

  await box.fill("horseshoe");
  const venues = page.getByRole("region", { name: /VENUES/ });
  await expect(venues.getByRole("link", { name: /The Horseshoe Tavern/ })).toBeVisible();

  // Only shows: the venue list goes.
  await page.getByRole("button", { name: "Shows", exact: true }).click();
  await expect(venues).toBeHidden();
  await page.getByRole("button", { name: "All", exact: true }).click();

  // Nothing matches.
  await box.fill("zzzqqq");
  await expect(page.getByText("No results for “zzzqqq”")).toBeVisible();

  // Genre shortcuts when the box is empty, and the chosen genre can be taken off.
  await box.fill("");
  await page.getByRole("button", { name: "jazz", exact: true }).click();
  await expect(page.getByRole("button", { name: "Remove the jazz genre" })).toBeVisible();
  await page.getByRole("button", { name: "Remove the jazz genre" }).click();
  await expect(page.getByRole("heading", { name: "BROWSE BY GENRE" })).toBeVisible();

  // Discover links here too.
  await page.goto("/discover");
  await page.getByRole("link", { name: "Search venues, shows and artists" }).click();
  await expect(page).toHaveURL(/\/search$/);
});

test("settings explain installing the app and replay the tutorial", async ({ page }) => {
  await devSignIn(page);
  await openSettings(page);
  // A test browser never offers to install, so the row says how to from the browser's menu.
  await expect(page.getByTestId("install-app")).toContainText(
    "In your browser's menu, choose Install or Add to Home Screen",
  );
  await page.getByRole("button", { name: /Show Tutorial/ }).click();
  const tutorial = page.getByRole("dialog", { name: "Find Live Music Tonight" });
  await expect(tutorial).toBeVisible();
  await tutorial.getByRole("button", { name: "Skip" }).click();
  await expect(tutorial).toBeHidden();

  // The manifest and icons a phone installs from.
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ short_name: "BardFinder", display: "standalone" });
  for (const icon of manifest.icons) {
    const res = await page.request.get(icon.src);
    expect(res.headers()["content-type"]).toBe("image/png");
  }
});

test("offline: a banner says when the connection drops and comes back", async ({
  page,
  context,
}) => {
  await devSignIn(page);
  await context.setOffline(true);
  await expect(page.getByText("You're offline. Some features won't work.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Back online!")).toBeVisible();
  await expect(page.getByText("Back online!")).toBeHidden({ timeout: 10_000 });
});

test("offline: pages that can't load show the offline page", async ({
  page,
  context,
  browserName,
}) => {
  // Playwright only runs page loads through service workers in Chromium; in its Firefox,
  // offline loads skip the worker, so this can't be tested there.
  test.skip(browserName !== "chromium", "Playwright supports service workers in Chromium only");
  await devSignIn(page);
  // The service worker saves the offline page once it's installed.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  await page.goto("/discover").catch(() => {});
  await expect(page.getByRole("heading", { name: "You're Offline" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page.getByRole("heading", { name: /Discover/ })).toBeVisible();
});
