import { expect, test, type Browser } from "@playwright/test";
import { makeCharacter } from "./helpers";

// A venue manager deletes their account and leaves their venue to the admins: it comes off the
// map, shows up in Admin → Removals, and an admin keeps it (back on the map, no manager).

async function signedIn(browser: Browser, email: string, admin = false) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/signin");
  await page.getByLabel("Dev Email").fill(email);
  if (admin) await page.getByLabel("Sign in as an admin").check();
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await makeCharacter(page, admin ? "Admin Bard" : "Leaving Bard");
  return page;
}

test("a manager leaves their venue to the admins, and an admin keeps it", async ({ browser }) => {
  test.setTimeout(120_000);
  const ownerEmail = `e2e-leaver-${Date.now()}@example.test`;
  const owner = await signedIn(browser, ownerEmail);
  const admin = await signedIn(browser, `e2e-remover-${Date.now()}@example.test`, true);

  // The admin asks the player to run The Horseshoe Tavern; the player accepts.
  await admin.goto("/admin");
  await admin.getByRole("tab", { name: "Owners" }).click();
  await admin.getByPlaceholder("Find any venue by name…").fill("Horseshoe Tavern");
  const ownerCard = admin.locator("div", {
    has: admin.getByRole("link", { name: "The Horseshoe Tavern" }),
  });
  await ownerCard.last().getByPlaceholder("Username or account email").fill(ownerEmail);
  await ownerCard
    .last()
    .getByRole("button", { name: /Set Manager|Change Manager/ })
    .click();
  await expect(admin.getByText("Request sent to their Inbox.")).toBeVisible();
  await owner.goto("/inbox");
  await owner.getByRole("button", { name: "Accept running The Horseshoe Tavern" }).click();

  // Deleting the account asks what happens to it; leaving the default leaves it to the admins.
  await owner.goto("/settings");
  await owner.getByRole("button", { name: /Delete Account/ }).click();
  const dialog = owner.getByRole("dialog", { name: "Delete Account?" });
  await expect(dialog.getByRole("group", { name: "Your Venues" })).toBeVisible();
  await expect(dialog.getByLabel("The Horseshoe Tavern")).toHaveValue("ADMIN");
  // Dev sign-in accounts have no password: any text passes.
  await dialog.getByLabel("Password").fill("anything");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    owner.getByText(
      "Your account will be deleted in 30 days. Changed your mind? Sign in again before then.",
    ),
  ).toBeVisible();

  // The admin's Inbox notice opens the Removals tab.
  await admin.goto("/inbox");
  await admin
    .getByText(/deleted their account/)
    .first()
    .click();
  await expect(admin).toHaveURL(/\/admin\?tab=removals/);
  const card = admin.getByRole("region", { name: "The Horseshoe Tavern" });
  await expect(card.getByText(ownerEmail)).toBeVisible();

  await card.getByRole("button", { name: "Keep Venue" }).click();
  await expect(admin.getByText("The Horseshoe Tavern is back on the map")).toBeVisible();
  await expect(admin.getByText("No venues waiting to be removed")).toBeVisible();
});
