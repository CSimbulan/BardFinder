import { expect, test, type Page } from "@playwright/test";
import { devSignIn } from "./helpers";

// Check-ins by location, the reward screen and daily quests. Check-ins only work while a show is
// on at the venue, so each test first puts one on. The browser's location is faked; QR scanning
// needs a real camera, so the API tests (test/points.test.ts) cover the QR codes.

// The Horseshoe Tavern (v1), and the Cameron House (v20), about 145 m away from it.
const HORSESHOE = { latitude: 43.6490702, longitude: -79.3958951 };
const CAMERON_HOUSE = { latitude: 43.648621, longitude: -79.397584 };

/** The reward screen after a check-in at the venue. */
const reward = (page: Page, venue: string) => page.getByRole("dialog", { name: venue });

/** Toronto's date ("YYYY-MM-DD") and clock ("HH:MM") `minutesFromNow` from now. */
function torontoNow(minutesFromNow = 0) {
  const at = new Date(Date.now() + minutesFromNow * 60_000);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(at);
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Toronto",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(at);
  return { date, clock };
}

/** Creates a free show at the venue, on from this minute for two hours, as the signed-in player. */
async function showOnNow(page: Page, venueId: string, title: string) {
  const start = torontoNow();
  const input = {
    venueId,
    title,
    date: start.date,
    startTime: start.clock,
    // Earlier than the start means after midnight.
    endTime: torontoNow(120).clock,
    genre: "rock",
    admission: "FREE",
    price: 0,
  };
  const result = await page.evaluate(
    async (variables) => {
      const response = await fetch("/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: "mutation ($input: EventInput!) { createEvent(input: $input) { id } }",
          variables,
        }),
      });
      return response.json();
    },
    { input },
  );
  expect(result.errors).toBeUndefined();
}

test.describe("standing at the Horseshoe", () => {
  test.use({ geolocation: HORSESHOE, permissions: ["geolocation"] });

  test("the map offers a check-in nearby during a show, and today's quests can be claimed", async ({
    page,
  }) => {
    // An admin, so the show they put on needs no venue's yes.
    await devSignIn(page, { admin: true });
    await expect(page.getByRole("link", { name: "Store, 0 points" })).toBeVisible();
    await showOnNow(page, "v1", "E2E Nearby Night");
    await page.reload();

    const nearby = page.getByRole("region", { name: "You're near The Horseshoe Tavern" });
    await nearby.getByRole("button", { name: "✓ Check In Here" }).click();

    const screen = reward(page, "The Horseshoe Tavern");
    await expect(screen.getByText("+10", { exact: true })).toBeVisible();
    await expect(screen.getByText(/Show #1 attended/)).toBeVisible();
    await screen.getByRole("button", { name: "Let's go! 🎸" }).click();
    await expect(screen).toBeHidden();
    // The card doesn't come back for a venue you've checked in at today.
    await expect(nearby).toBeHidden();
    await expect(page.getByRole("link", { name: "Store, 10 points" })).toBeVisible();

    // Profile: three daily quests, and the 1-week streak.
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "My Bard" })
      .click();
    const quests = page.getByRole("region", { name: "Quests" });
    await expect(quests.getByRole("listitem")).toHaveCount(3);
    const streak = page.getByText("week streak", { exact: true }).locator("..");
    await expect(streak).toContainText(/1\s*week streak/);

    // Claim whatever is ready on the Daily tab (Drop By always is).
    const complete = quests.getByRole("button", { name: /^Complete / });
    await expect(complete.first()).toBeVisible();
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
    // An admin, so the show they put on needs no venue's yes.
    await devSignIn(page, { admin: true });
    await showOnNow(page, "v1", "E2E Venue Night");
    await page.goto("/venue/v1");
    await page.getByRole("button", { name: /I'm Here — Check In/ }).click();
    const scanner = page.getByRole("dialog", { name: "Scan Venue QR Code" });
    await expect(scanner.getByText(/check in while the show is on/)).toBeVisible();
    const useLocation = scanner.getByRole("button", { name: "Use My Location Instead" });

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
