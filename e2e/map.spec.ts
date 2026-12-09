import { expect, test, type Page } from "@playwright/test";

// The map, venue pages and the admin QR page on dev:local, which loads the hand-picked venues
// plus the saved copy of OpenStreetMap's (prisma/seed/osm-venues-toronto.json).

// The Horseshoe Tavern (v1), where the tests pretend to be standing.
const HORSESHOE = { latitude: 43.6490702, longitude: -79.3958951 };

async function devSignIn(page: Page, { admin = false } = {}) {
  await page.goto("/signin");
  await page.getByLabel("Dev Email").fill(`e2e-map-${Date.now()}@example.test`);
  if (admin) await page.getByLabel("Sign in as an admin").check();
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
}

test.describe("with the location at the Horseshoe", () => {
  test.use({ geolocation: HORSESHOE, permissions: ["geolocation"] });

  test("the map shows venues; a pin opens its details, then the venue page", async ({ page }) => {
    await devSignIn(page);
    // Venues load as pins and cluster bubbles.
    await expect(page.locator(".bf-pin, .bf-cluster").first()).toBeVisible();

    // Go to where we are and zoom in past the clusters (keyboard zoom on the map).
    await page.getByRole("button", { name: "My Location" }).click();
    const map = page.locator(".leaflet-container");
    await map.focus();
    await map.press("+");
    await map.press("+");
    const pin = page.getByRole("button", { name: "The Horseshoe Tavern", exact: true });
    await pin.click();

    const sheet = page.getByRole("dialog", { name: "The Horseshoe Tavern" });
    await expect(sheet.getByText("📍 370 Queen Street West")).toBeVisible();
    await expect(sheet.getByText("10% off drinks for BardFinder users!")).toBeVisible();
    // Hours from OpenStreetMap, or the note that there are none.
    await expect(
      sheet.getByText(/Open now|Closed|Hours vary|Open 24 hours|Hours not listed/),
    ).toBeVisible();

    await sheet.getByRole("link", { name: "View Venue" }).click();
    await expect(page).toHaveURL(/\/venue\/v1$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "The Horseshoe Tavern" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "HOURS" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Get Directions" })).toBeVisible();
    // Not an admin: no QR code link.
    await expect(page.getByRole("link", { name: "Venue QR Code" })).toHaveCount(0);
  });
});

test("only admins can open a venue's printable QR code", async ({ page }) => {
  await devSignIn(page);
  await page.goto("/venue/v1/qr");
  await expect(page.getByRole("heading", { name: "This page left the stage" })).toBeVisible();

  // Sign in again as an admin (a signed-in visit to /signin would skip the form).
  await page.context().clearCookies();
  await devSignIn(page, { admin: true });
  await page.goto("/venue/v1");
  await page.getByRole("link", { name: "Venue QR Code" }).click();
  await expect(page.getByRole("heading", { name: "Venue QR Code" })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Check-in QR code for The Horseshoe Tavern" }),
  ).toBeVisible();
  await expect(page.getByText("+25 points")).toBeVisible();
});

test("tabs that aren't rebuilt yet say so, and lead back to the map", async ({ page }) => {
  await devSignIn(page);
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Discover" }).click();
  await expect(page.getByRole("heading", { name: "Coming Back Soon" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Map" }).click();
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();

  await nav.getByRole("button", { name: "More" }).click();
  await page.getByRole("dialog", { name: "More" }).getByRole("link", { name: /Store/ }).click();
  await expect(page.getByRole("heading", { name: "Coming Back Soon" })).toBeVisible();

  await page.goto("/not-a-page");
  await expect(page.getByRole("heading", { name: "This page left the stage" })).toBeVisible();
});

test("an unknown venue says so", async ({ page }) => {
  await devSignIn(page);
  await page.goto("/venue/no-such-venue");
  await expect(page.getByText("Venue not found.")).toBeVisible();
});
