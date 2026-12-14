import { expect, test, type Page } from "@playwright/test";
import { devSignIn, skipInFirefox } from "./helpers";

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
  await card.getByRole("button", { name: "Going", pressed: false }).click();
  await expect(card.getByRole("button", { name: "Going", pressed: true })).toBeVisible();

  await page.goto("/my-events");
  await expect(page.getByRole("tab", { name: "Going (1)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The Beaches" })).toBeVisible();
  await page.getByRole("button", { name: "Remove The Beaches" }).click();
  await expect(page.getByText("No upcoming shows")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Going (0)" })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: /^TODAY — .* \(\d+ SHOWS\)$/ })).toBeVisible();
  await expect(page.getByText("The Beaches", { exact: true })).toBeVisible();
});

test("Host a Show is in the More menu and on the Shows tab", async ({ page }) => {
  await devSignIn(page);
  await page.goto("/discover");
  await page
    .getByRole("main")
    .getByRole("link", { name: /Host a Show/ })
    .click();
  await expect(page).toHaveURL(/\/create-event$/);

  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByRole("dialog", { name: "More" })
    .getByRole("link", { name: /Host a Show/ })
    .click();
  await expect(page).toHaveURL(/\/create-event$/);
});

test("create an event, edit it, then cancel it", async ({ page }) => {
  // An admin, so it goes on without waiting for the venue (the next test covers that).
  await devSignIn(page, { admin: true });
  await page.goto("/my-events");
  await page.getByRole("tab", { name: /Hosting/ }).click();
  await page.getByRole("button", { name: "+ Create New Event" }).click();
  await expect(page).toHaveURL(/\/create-event$/);

  // A form with nothing in it says what's missing first.
  const create = page.getByRole("button", { name: "Create Event →" });
  await create.click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Give the event a name");

  await page.getByLabel("EVENT NAME *").fill("E2E Jazz Jam");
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
  // There's no artist to type: bands are invited to the lineup.
  await expect(page.getByRole("button", { name: "Invite Bands" })).toBeVisible();

  await page.getByRole("button", { name: "View Event" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "E2E Jazz Jam" })).toBeVisible();
  await expect(page.getByText("$12.50")).toBeVisible();
  await expect(page.getByText("Bring your horn.")).toBeVisible();

  // Edit: make it free and rename it.
  await page.getByRole("link", { name: "Edit" }).click();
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

  // Unpublish it to make fixes, then put it back.
  await page.getByRole("button", { name: "Unpublish to Make Fixes" }).click();
  await expect(page.getByText(/^Unpublished: it's off the listings/)).toBeVisible();
  await page.getByRole("button", { name: "Publish Show" }).click();
  await expect(page.getByText(/^Published ✓/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpublish to Make Fixes" })).toBeVisible();

  // It's on Discover for everyone.
  const card = await findShow(page, "E2E Jazz Jam 2");
  await expect(card.getByText("The Horseshoe Tavern")).toBeVisible();

  // Cancel it from My Shows.
  await page.goto("/my-events");
  await page.getByRole("tab", { name: "Hosting (1)" }).click();
  await page.getByRole("link", { name: /^View Event/ }).click();
  await expect(page).toHaveURL(/\/event\/[^/]+$/);
  await page.goBack();
  await page.getByRole("tab", { name: "Hosting (1)" }).click();
  await page.getByRole("button", { name: "Cancel Show" }).click();
  const dialog = page.getByRole("dialog", { name: "Cancel This Show?" });
  await dialog.getByRole("button", { name: "Cancel Show" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();

  await page.goto("/discover");
  await page.getByRole("searchbox", { name: "Search shows" }).fill("E2E Jazz Jam 2");
  await expect(page.getByText("No shows found")).toBeVisible();
});

test("a show at someone else's venue waits for the venue's yes in the Inbox", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  // Chromium and Firefox share one database on CI: a title unique to this run.
  const title = `E2E Request Night ${Math.random().toString(36).slice(2, 6)}`;
  const ann = await (await browser.newContext()).newPage();
  await devSignIn(ann, { label: "ann" });
  await ann.goto("/create-event");
  await ann.getByLabel("EVENT NAME *").fill(title);
  await ann.getByLabel("VENUE NAME *").fill("Horseshoe");
  await ann.getByRole("option", { name: /The Horseshoe Tavern/ }).click();
  await ann.getByRole("button", { name: "Create Event →" }).click();
  await expect(ann.getByRole("heading", { name: "Request Sent!" })).toBeVisible();
  await expect(ann.getByText(/We asked The Horseshoe Tavern to say yes/)).toBeVisible();
  await ann.getByRole("button", { name: "View Event" }).click();
  await expect(ann.getByText(/^Waiting for the venue to say yes/)).toBeVisible();
  const showUrl = ann.url();

  // Nobody runs the Horseshoe, so an admin answers, from the Inbox.
  const admin = await (await browser.newContext()).newPage();
  await devSignIn(admin, { label: "admin", admin: true });
  // The header's bell has the same name, so use the tab bar's link.
  await admin
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: /^Inbox, \d+ new$/ })
    .click();
  const requests = admin.getByRole("region", { name: "Requests" });
  await expect(requests.getByText(`${title} at The Horseshoe Tavern?`)).toBeVisible();
  await requests.getByRole("button", { name: `Say Yes: ${title}` }).click();
  await expect(admin.getByText(`${title} is on`)).toBeVisible();

  // Ann hears about it, and the show is on.
  await ann.goto("/inbox");
  await expect(ann.getByText(`The Horseshoe Tavern said yes to ${title}`)).toBeVisible();
  await ann.goto(showUrl);
  await expect(ann.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(ann.getByText(/^Waiting for the venue/)).toBeHidden();
});

test("the map lists tonight's shows and filters pins by genre", async ({ page }) => {
  skipInFirefox();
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
