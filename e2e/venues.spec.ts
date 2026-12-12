import { expect, test, type Browser, type Page } from "@playwright/test";
import { torontoDay } from "../src/lib/toronto-time";
import { devSignIn } from "./helpers";

// Venues players add and run: Add Venue → an admin approves it → its new manager posts an open
// slot → a band requests to play and applies → the manager approves the request.

async function signedIn(browser: Browser, options: { admin?: boolean; label: string }) {
  const page = await (await browser.newContext()).newPage();
  await devSignIn(page, options);
  return page;
}

async function openDrawerLink(page: Page, name: string | RegExp) {
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("dialog", { name: "More" }).getByRole("link", { name }).click();
}

test("a player adds a venue, an admin approves it, and bands can book it", async ({ browser }) => {
  test.setTimeout(120_000);
  const venueName = `The Rusty Anchor ${Date.now() % 100000}`;

  // A player adds a bar, pinned on the map.
  const owner = await signedIn(browser, { label: "owner" });
  await openDrawerLink(owner, /Add Venue/);
  await owner.getByRole("button", { name: /Bar \/ Pub/ }).click();
  await owner.getByLabel("VENUE / EVENT NAME *").fill(venueName);
  await owner.getByLabel("DESCRIPTION *").fill("Folk on Thursdays, rock on weekends.");
  await owner.getByLabel("ADDRESS *").fill("123 Queen St W, Toronto");
  // Forgetting the pin is caught before the next step.
  await owner.getByRole("button", { name: "Next: Verify & Submit →" }).click();
  await expect(owner.getByText("Pin the location on the map")).toBeVisible();
  // Pinned by the GPS button (the map itself needs WebGL, which CI's Firefox lacks).
  await owner.context().grantPermissions(["geolocation"]);
  await owner.context().setGeolocation({ latitude: 43.6487, longitude: -79.3958 });
  await owner.getByRole("button", { name: /Pin my exact location/ }).click();
  await expect(owner.getByRole("button", { name: /Location pinned!/ })).toBeVisible();
  await owner.getByRole("button", { name: "Next: Verify & Submit →" }).click();
  await owner.getByRole("checkbox", { name: /accurate and truthful/ }).click();
  await owner.getByRole("button", { name: "Submit for Review" }).click();
  await expect(owner.getByRole("heading", { name: "Submitted!" })).toBeVisible();

  // The map's venue list (here in Create Event's venue picker) doesn't have it yet.
  const findInVenueList = async () => {
    await owner.goto("/create-event");
    await owner.getByLabel("VENUE NAME *").fill(venueName);
    return owner.getByRole("option", { name: new RegExp(venueName) });
  };
  await expect(await findInVenueList()).toHaveCount(0);

  // An admin approves it, making the player its manager.
  const admin = await signedIn(browser, { admin: true, label: "admin" });
  await openDrawerLink(admin, /Admin/);
  const card = admin.locator("div", { has: admin.getByText(venueName, { exact: true }) }).filter({
    has: admin.getByRole("button", { name: "✓ Approve" }),
  });
  await card
    .last()
    .getByRole("checkbox", { name: /venue's manager/ })
    .check();
  await card.last().getByRole("button", { name: "✓ Approve" }).click();
  await expect(admin.getByText(`✓ ${venueName} is on the map`)).toBeVisible();
  // A refresh shows it straight away: the browser checks its copy of the list every time.
  await expect(await findInVenueList()).toBeVisible();

  // The player now has the venue's dashboard, and posts an open slot.
  // Venues you run are folded into the More menu's My Venues group.
  await owner.goto("/");
  await owner.getByRole("button", { name: "More", exact: true }).click();
  const more = owner.getByRole("dialog", { name: "More" });
  await more.getByRole("button", { name: /My Venues \(1\)/ }).click();
  await more.getByRole("link", { name: venueName }).click();
  await expect(owner.getByText("Venue Manager")).toBeVisible();
  const dashboard = owner.url();
  const venuePath = new URL(dashboard).pathname.replace(/\/dashboard$/, "");
  await owner.getByRole("tab", { name: "Open Slots" }).click();
  await owner.getByRole("button", { name: "+ Post Open Slot" }).click();
  await owner.getByLabel("Slot Title").fill("Opening Act Wanted");
  await owner.getByLabel("Slot Date").fill(torontoDay());
  await owner.getByLabel("Pay").fill("$150");
  await owner.getByRole("button", { name: "Post Slot" }).click();
  await expect(owner.getByText("Open slot posted!")).toBeVisible();
  await expect(owner.getByText("0 applicants")).toBeVisible();

  // A band requests to play and applies for the slot.
  const band = await signedIn(browser, { label: "band" });
  await band.goto(venuePath);
  await band.getByRole("button", { name: "Request to Play" }).click();
  const request = band.getByRole("dialog", { name: /Request to Play at/ });
  await request.getByLabel("ARTIST / BAND NAME *").fill("The Rest Stops");
  await request.getByLabel("INSTAGRAM (optional)").fill("@reststops");
  await request.getByRole("button", { name: "Send Request" }).click();
  await expect(request.getByRole("heading", { name: "Request Sent!" })).toBeVisible();
  await request.getByRole("button", { name: "Done" }).click();
  await expect(band.getByRole("button", { name: "Request Sent · Waiting" })).toBeDisabled();
  await band.getByRole("button", { name: "Apply" }).click();
  const apply = band.getByRole("dialog", { name: /Apply: Opening Act Wanted/ });
  await apply.getByLabel("ARTIST / BAND NAME *").fill("The Rest Stops");
  await apply.getByRole("button", { name: "Apply" }).click();
  await apply.getByRole("button", { name: "Done" }).click();
  await expect(band.getByText("✓ Applied")).toBeVisible();

  // The manager's open dashboard picks up the request by itself (it checks every 30 s), then
  // approves it; the band sees it approved.
  await owner.getByRole("tab", { name: "Requests (1)" }).click({ timeout: 40_000 });
  await expect(owner.getByText("@reststops").first()).toBeVisible();
  await owner.getByRole("button", { name: "✓ Approve" }).click();
  await expect(owner.getByText("✓ The Rest Stops approved!")).toBeVisible();
  await owner.getByRole("tab", { name: "Open Slots" }).click();
  await owner.getByRole("button", { name: /1 applicant/ }).click();
  await expect(owner.getByText(/· from /)).toBeVisible();
  // The manager accepts the application: the band is booked and the slot is filled.
  await owner.getByRole("button", { name: "Accept The Rest Stops for Opening Act Wanted" }).click();
  await expect(owner.getByText("✓ The Rest Stops is booked!")).toBeVisible();
  await expect(owner.getByText("✓ FILLED")).toBeVisible();
  await expect(owner.getByText("✓ Booked")).toBeVisible();
  await band.reload();
  await expect(band.getByRole("button", { name: "Request Approved" })).toBeVisible();
  await expect(band.getByRole("button", { name: "Apply" })).toBeHidden();
});

test("only admins can open the admin page, and players can claim a venue", async ({ page }) => {
  await devSignIn(page, { label: "claimer" });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "This page left the stage" })).toBeVisible();

  await page.goto("/venue/v1");
  await page.getByRole("button", { name: "Run this venue? Claim it" }).click();
  const claim = page.getByRole("dialog", { name: /Claim/ });
  await claim.getByRole("button", { name: "Submit Claim" }).click();
  await expect(claim.getByRole("alert")).toHaveText("Enter your name");
  await claim.getByLabel("YOUR NAME").fill("Ann Owner");
  await claim.getByRole("button", { name: "Submit Claim" }).click();
  await expect(claim.getByRole("heading", { name: "Request Submitted!" })).toBeVisible();
  await claim.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Your claim on this venue is waiting for review.")).toBeVisible();
});
