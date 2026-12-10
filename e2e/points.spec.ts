import { expect, test, type Page } from "@playwright/test";
import { devSignIn } from "./helpers";

// Check-ins and daily quests. Check-ins are by the venue's QR code only, while a show is on there;
// scanning needs a real camera, so the API tests (test/points.test.ts) cover the codes and the
// rules. Here: the button shows up once a show is on, and the scanner has no location fallback.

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
    artistName: title,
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

test("today's quests can be claimed", async ({ page }) => {
  await devSignIn(page);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Profile" })
    .click();
  const quests = page.getByRole("region", { name: "Quests" });
  await expect(quests.getByRole("listitem")).toHaveCount(3);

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

  // Weekly quests are for going out.
  await quests.getByRole("tab", { name: /Weekly/ }).click();
  await expect(quests.getByRole("listitem")).toHaveCount(3);
});

test("a venue offers a QR check-in while a show is on", async ({ page }) => {
  await devSignIn(page);
  // The Cameron House (v20).
  await showOnNow(page, "v20", "E2E Late Set");
  await page.goto("/venue/v20");
  await page.getByRole("button", { name: /I'm Here — Check In/ }).click();
  const scanner = page.getByRole("dialog", { name: "Scan Venue QR Code" });
  await expect(scanner.getByText(/check in while the show is on/)).toBeVisible();
  await expect(scanner.getByRole("button", { name: /Use My Location/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(scanner).toBeHidden();
});
