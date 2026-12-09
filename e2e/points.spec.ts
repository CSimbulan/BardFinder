import { expect, test, type Page } from "@playwright/test";
import { devSignIn } from "./helpers";

// Check-ins by location, the reward screen and daily quests. The browser's location is faked;
// QR scanning needs a real camera, so the API tests (test/points.test.ts) cover the QR codes.

// The Horseshoe Tavern (v1), and the Cameron House (v20), about 145 m away from it.
const HORSESHOE = { latitude: 43.6490702, longitude: -79.3958951 };
const CAMERON_HOUSE = { latitude: 43.648621, longitude: -79.397584 };

/** The reward screen after a check-in at the venue. */
const reward = (page: Page, venue: string) => page.getByRole("dialog", { name: venue });

test.describe("standing at the Horseshoe", () => {
  test.use({ geolocation: HORSESHOE, permissions: ["geolocation"] });

  test("the map offers a check-in nearby, and today's quests can be claimed", async ({ page }) => {
    await devSignIn(page);
    await expect(page.getByText("⭐ 0")).toBeVisible();

    const nearby = page.getByRole("region", { name: "You're near The Horseshoe Tavern" });
    await nearby.getByRole("button", { name: "✓ Check In Here" }).click();

    const screen = reward(page, "The Horseshoe Tavern");
    await expect(screen.getByText("+10", { exact: true })).toBeVisible();
    await expect(screen.getByText(/Show #1 attended/)).toBeVisible();
    await screen.getByRole("button", { name: "Let's go! 🎸" }).click();
    await expect(screen).toBeHidden();
    // The card doesn't come back for a venue you've checked in at today.
    await expect(nearby).toBeHidden();
    await expect(page.getByText("⭐ 10")).toBeVisible();

    // Profile: three quests for today, and the 1-week streak.
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Profile" })
      .click();
    const quests = page.getByRole("region", { name: "Daily Quests" });
    await expect(quests.getByRole("listitem")).toHaveCount(3);
    const streak = page.getByText("week streak", { exact: true }).locator("..");
    await expect(streak).toContainText(/1\s*week streak/);

    // Claim whatever the check-in finished (Check In Tonight and New Venue, when picked).
    const complete = quests.getByRole("button", { name: /^Complete / });
    const ready = await complete.count();
    for (let i = 0; i < ready; i++) {
      await complete.first().click();
      await expect(complete).toHaveCount(ready - i - 1);
    }
    // The rest still show their progress.
    await expect(quests.getByLabel(/ of \d done$/)).toHaveCount(3 - ready);
  });
});

test.describe("on a venue's page", () => {
  test.use({ geolocation: CAMERON_HOUSE, permissions: ["geolocation"] });

  test("the scanner checks in by location, within 100 m and once a day", async ({
    page,
    context,
  }) => {
    await devSignIn(page);
    await page.goto("/venue/v1");
    await page.getByRole("button", { name: /I'm Here — Check In/ }).click();
    const scanner = page.getByRole("dialog", { name: "Scan Venue QR Code" });
    const useLocation = scanner.getByRole("button", { name: "📍 Use My Location Instead" });

    // Too far away.
    await useLocation.click();
    await expect(
      scanner.getByText(/You're about \d+ m from The Horseshoe Tavern\. Get within 100 m/),
    ).toBeVisible();

    // Walk over and try again.
    await context.setGeolocation(HORSESHOE);
    await useLocation.click();
    const screen = reward(page, "The Horseshoe Tavern");
    await expect(screen.getByText("+10", { exact: true })).toBeVisible();
    await screen.getByRole("button", { name: "Let's go! 🎸" }).click();
    await expect(page.getByText("You've been here 1 time")).toBeVisible();

    // A second check-in the same day is refused.
    await page.getByRole("button", { name: /I'm Here — Check In/ }).click();
    await useLocation.click();
    await expect(
      scanner.getByText(
        "You already checked in at The Horseshoe Tavern today. Come back tomorrow!",
      ),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(scanner).toBeHidden();
  });
});
