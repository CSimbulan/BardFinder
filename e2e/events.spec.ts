import { expect, test, type Page } from "@playwright/test";
import { devSignIn } from "./helpers";

// Shows on dev:local, which loads the made-up sample events dated around today (The Beaches play
// the Horseshoe tonight). Covers Discover, My Events, Create/Edit/Cancel, the artist page, the
// Calendar and the map's Live Now and genre filter.

/** Discover, searched down to one show's card. */
async function findShow(page: Page, search: string) {
  await page.goto("/discover");
  await page.getByRole("searchbox", { name: "Search shows" }).fill(search);
  const card = page.getByRole("article").filter({ hasText: search });
  await expect(card).toHaveCount(1);
  return card;
}

test("say you're going from Discover, then take it back in My Events", async ({ page }) => {
  await devSignIn(page);
  const card = await findShow(page, "The Beaches");
  await expect(card.getByText("TONIGHT")).toBeVisible();
  await card.getByRole("button", { name: "+ Going" }).click();
  await expect(card.getByRole("button", { name: "✓ Going" })).toBeVisible();

  await page.goto("/my-events");
  await expect(page.getByRole("tab", { name: "✅ Going (1)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The Beaches" })).toBeVisible();
  await page.getByRole("button", { name: "Remove The Beaches" }).click();
  await expect(page.getByText("No upcoming shows")).toBeVisible();
  await expect(page.getByRole("tab", { name: "✅ Going (0)" })).toBeVisible();
});

test("an artist's page lists their shows; the Calendar shows today's", async ({ page }) => {
  await devSignIn(page);
  const card = await findShow(page, "The Beaches");
  await card.getByRole("link", { name: "The Beaches" }).click();
  await expect(page).toHaveURL(/\/artist\/The%20Beaches$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Beaches" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "UPCOMING SHOWS (1)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Spotify" })).toBeVisible();

  await page.goto("/calendar");
  await expect(page.getByRole("heading", { name: /^🎵 TODAY — .* \(\d+ SHOWS\)$/ })).toBeVisible();
  await expect(page.getByText("The Beaches", { exact: true })).toBeVisible();
});

test("create an event, edit it, then cancel it", async ({ page }) => {
  await devSignIn(page);
  await page.goto("/my-events");
  await page.getByRole("tab", { name: /My Shows/ }).click();
  await page.getByRole("button", { name: "+ Create New Event" }).click();
  await expect(page).toHaveURL(/\/create-event$/);

  // A form with nothing in it says what's missing first.
  const create = page.getByRole("button", { name: "Create Event →" });
  await create.click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Give the event a name");

  await page.getByLabel("EVENT NAME *").fill("E2E Jazz Jam");
  await page.getByLabel("ARTIST *").fill("The E2E Quartet");
  await page.getByLabel("VENUE NAME *").fill("Horseshoe");
  await page.getByRole("option", { name: /The Horseshoe Tavern/ }).click();
  // Free by default, with the price greyed out; a paid show needs a price and a ticket link.
  await expect(page.getByLabel("TICKET PRICE")).toBeDisabled();
  await page.getByLabel("ADMISSION *").selectOption("PAID");
  await page.getByLabel("TICKET PRICE").fill("12.5");
  await page.getByLabel("DESCRIPTION").fill("Bring your horn.");
  await create.click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Paid shows need a ticket link",
  );
  await page.getByLabel("TICKET LINK").fill("https://tickets.example.com/jazz");
  await create.click();
  await expect(page.getByRole("heading", { name: "Event Created!" })).toBeVisible();

  await page.getByRole("button", { name: "🎤 View Event" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "E2E Jazz Jam" })).toBeVisible();
  await expect(page.getByText("$12.50")).toBeVisible();
  await expect(page.getByText("Bring your horn.")).toBeVisible();

  // Edit: make it free and rename it.
  await page.getByRole("link", { name: "✏️ Edit" }).click();
  await expect(page.getByLabel("EVENT NAME *")).toHaveValue("E2E Jazz Jam");
  await expect(page.getByLabel("ADMISSION *")).toHaveValue("PAID");
  await page.getByLabel("EVENT NAME *").fill("E2E Jazz Jam 2");
  await page.getByLabel("ADMISSION *").selectOption("FREE");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Changes saved ✓")).toBeVisible();
  // The page then drops ?saved from the address; wait for that, or in Firefox it can cancel the
  // next page load (NS_BINDING_ABORTED).
  await expect(page).toHaveURL(/\/event\/[^/?]+$/);
  await expect(page.getByRole("heading", { level: 1, name: "E2E Jazz Jam 2" })).toBeVisible();
  await expect(page.getByText("Free", { exact: true })).toBeVisible();

  // Unpublish it to change it, then put it back.
  await page.getByRole("button", { name: "⏸️ Unpublish to Change" }).click();
  await expect(page.getByText(/^Unpublished: it's off the listings/)).toBeVisible();
  await page.getByRole("button", { name: "📣 Publish Show" }).click();
  await expect(page.getByText(/^Published ✓/)).toBeVisible();
  await expect(page.getByRole("button", { name: "⏸️ Unpublish to Change" })).toBeVisible();

  // It's on Discover for everyone.
  const card = await findShow(page, "The E2E Quartet");
  await expect(card.getByText("📍 The Horseshoe Tavern")).toBeVisible();

  // Cancel it from My Shows.
  await page.goto("/my-events");
  await page.getByRole("tab", { name: "🎤 My Shows (1)" }).click();
  await page.getByRole("button", { name: "Cancel Show" }).click();
  const dialog = page.getByRole("dialog", { name: "Cancel This Show?" });
  await dialog.getByRole("button", { name: "Cancel Show" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();

  await page.goto("/discover");
  await page.getByRole("searchbox", { name: "Search shows" }).fill("The E2E Quartet");
  await expect(page.getByText("No shows found")).toBeVisible();
});

test("the map lists tonight's shows and filters pins by genre", async ({ page }) => {
  await devSignIn(page);
  const liveNow = page.getByRole("button", { name: /Live Now/ });
  await liveNow.click();
  await page
    .locator("#bf-live-now")
    .getByRole("button", { name: /The Beaches/ })
    .click();

  const sheet = page.getByRole("dialog", { name: "The Horseshoe Tavern" });
  await expect(sheet.getByText("LIVE TONIGHT")).toBeVisible();
  await expect(sheet.getByText("TONIGHT'S SHOWS")).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Filter by Genre" }).click();
  await page.getByRole("button", { name: "indie", exact: true }).click();
  await expect(page.getByRole("button", { name: "Clear filters" })).toBeVisible();
  // Only venues with an indie show tonight are left (The Beaches at the Horseshoe is one).
  await expect(page.locator(".bf-pin, .bf-cluster").first()).toBeVisible();
});
