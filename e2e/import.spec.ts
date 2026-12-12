import { expect, test } from "@playwright/test";
import { devSignIn } from "./helpers";

// dev:local imports the made-up Ticketmaster sample (prisma/seed/ticketmaster-sample.json), moved to
// today's dates, as the daily import would.

test("imported shows send people to Ticketmaster for tickets, at venues the import added", async ({
  page,
}) => {
  await devSignIn(page);
  await page.goto("/artist/Northern%20Static");
  await expect(page.getByRole("link", { name: "Tickets on Ticketmaster" })).toHaveAttribute(
    "href",
    "https://www.ticketmaster.ca/event/vvG1sample01",
  );

  // Scotiabank Arena isn't one of BardFinder's venues, so the import added it.
  await page.goto("/venue/tm-KovZpZAtest03");
  await expect(page.getByRole("heading", { level: 1, name: "Scotiabank Arena" })).toBeVisible();
  await expect(page.getByText("Lumen Parade").first()).toBeVisible();
});
