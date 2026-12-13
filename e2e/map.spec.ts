import { expect, test, type Page } from "@playwright/test";
import { devSignIn, skipInFirefox } from "./helpers";

// The map, venue pages and the admin QR page on dev:local, which loads the hand-picked venues
// plus the saved copy of OpenStreetMap's (prisma/seed/osm-venues-toronto.json).

// The Horseshoe Tavern (v1), where the tests pretend to be standing.
const HORSESHOE = { latitude: 43.6490702, longitude: -79.3958951 };

/**
 * After Show on Map: the venue's details are open, and its pin is picked out, zoomed in past the
 * clusters, in the middle of the strip of map left between the sky band and the details.
 */
async function expectPinInMiddle(page: Page, name: string) {
  const sheet = page.getByRole("dialog", { name });
  const pin = page.getByRole("button", { name, exact: true });
  await expect(pin).toBeInViewport();
  await expect(pin).toHaveClass(/bf-pin-btn--picked/);
  await expect(async () => {
    const pinBox = (await pin.locator(".bf-pin").boundingBox())!;
    const skyBox = (await page.locator(".bf-sky").boundingBox())!;
    const sheetBox = (await sheet.boundingBox())!;
    const middle = (skyBox.y + skyBox.height + sheetBox.y) / 2;
    expect(Math.abs(pinBox.y + pinBox.height / 2 - middle)).toBeLessThan(12);
  }).toPass();
}

test.describe("with the location at the Horseshoe", () => {
  test.use({ geolocation: HORSESHOE, permissions: ["geolocation"] });

  test("the map shows venues; a pin opens its details, then the venue page", async ({ page }) => {
    skipInFirefox();
    await devSignIn(page);
    // Venues load as pins and cluster bubbles.
    await expect(page.locator(".bf-pin, .bf-cluster").first()).toBeVisible();

    // Go to where we are and zoom in past the clusters (keyboard zoom on the map).
    await page.getByRole("button", { name: "My Location" }).click();
    const map = page.locator(".maplibregl-canvas");
    await map.focus();
    await map.press("+");
    await map.press("+");
    const pin = page.getByRole("button", { name: "The Horseshoe Tavern", exact: true });
    await pin.click();

    const sheet = page.getByRole("dialog", { name: "The Horseshoe Tavern" });
    await expect(sheet.getByText("370 Queen Street West")).toBeVisible();
    // The "You're nearby" card keeps out of the sheet's way.
    await expect(page.getByRole("region", { name: /You're near/ })).toBeHidden();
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

test("Show on Map glides to the venue and opens its details, with its pin in view", async ({
  page,
}) => {
  skipInFirefox();
  await devSignIn(page);
  await page.goto("/venue/v33");
  await page.getByRole("link", { name: "Show on Map" }).click();

  const sheet = page.getByRole("dialog", { name: "Charlemagne Cocktail Bar" });
  await expect(sheet.getByText("100 Portland St")).toBeVisible();
  await expectPinInMiddle(page, "Charlemagne Cocktail Bar");
});

test("Show on Map works after the map has been open, reaching the venue inside the app", async ({
  page,
}) => {
  skipInFirefox();
  // Signing in lands on the map, so the venue list is already loaded when Show on Map comes back
  // to it (unlike opening the venue page straight from its address, as in the test above).
  await devSignIn(page);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search shows" }).fill("Sneaky");
  await page.getByRole("link", { name: "Sneaky Dee's" }).first().click();
  await expect(page).toHaveURL(/\/venue\/v5$/);
  await page.getByRole("link", { name: "Show on Map" }).click();

  const sheet = page.getByRole("dialog", { name: "Sneaky Dee's" });
  await expect(sheet.getByText(/431 College St/)).toBeVisible();
  await expectPinInMiddle(page, "Sneaky Dee's");
  // Closing the details lets the pin go back to normal.
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Sneaky Dee's", exact: true })).not.toHaveClass(
    /bf-pin-btn--picked/,
  );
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

test("the Friends tab and the More menu lead to Friends; unknown pages say so", async ({
  page,
}) => {
  await devSignIn(page);
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Friends" }).click();
  await expect(page.getByRole("heading", { name: "Friends", level: 1 })).toBeVisible();
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("button", { name: /Overview/ })).toBeVisible();

  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByRole("dialog", { name: "More" })
    .getByRole("link", { name: /Friends/ })
    .click();
  await expect(page.getByRole("heading", { name: "Friends", level: 1 })).toBeVisible();

  await page.goto("/not-a-page");
  await expect(page.getByRole("heading", { name: "This page left the stage" })).toBeVisible();
});

test("an unknown venue says so", async ({ page }) => {
  await devSignIn(page);
  await page.goto("/venue/no-such-venue");
  await expect(page.getByText("Venue not found.")).toBeVisible();
});
