import { expect, test } from "@playwright/test";
import { devSignIn, makeCharacter, openSettings } from "./helpers";

// The character wizard, the store, Edit Character and deleting an account, on dev:local.

test("a new account makes its character before anything else", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Dev Email").fill(`e2e-wizard-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Name Your Bard" })).toBeVisible();

  // The app's pages send them back here until it's done.
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Name Your Bard" })).toBeVisible();

  // A rude name is refused before it's sent.
  const name = page.getByRole("textbox", { name: /display name/ });
  await name.fill("Big Shit");
  await expect(page.getByText("Please choose an appropriate name!")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next →" })).toBeDisabled();
  await name.fill("Night Owl");
  await page.getByRole("button", { name: "Next →" }).click();

  // A look, then genres (at least one), then in.
  await page.getByRole("button", { name: "Mohawk" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(page.getByRole("heading", { name: "Pick Your Genres" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Enter BardFinder/ })).toBeDisabled();
  await page.getByRole("button", { name: /shoegaze/i }).click();
  await page.getByRole("button", { name: /Enter BardFinder/ }).click();

  // The welcome tutorial, once: through every step to the end.
  const tutorial = page.getByRole("dialog");
  await expect(tutorial.getByRole("heading", { name: "Find Live Music Tonight" })).toBeVisible();
  for (const next of ["Check In & Earn Points", "Your Character", "Buskers"]) {
    await tutorial.getByRole("button", { name: "Next →" }).click();
    await expect(tutorial.getByRole("heading", { name: next })).toBeVisible();
  }
  // The dots jump straight to a step.
  await tutorial.getByRole("button", { name: "Step 7: It's All Free" }).click();
  await expect(tutorial.getByText("7 of 7")).toBeVisible();
  await tutorial.getByRole("button", { name: "🎵 Let's Go!" }).click();
  await expect(tutorial).toBeHidden();
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
  // The account remembers: it doesn't come back.
  await page.reload();
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  // The profile shows them; the wizard can't be done twice.
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Night Owl" })).toBeVisible();
  await expect(page.getByText("shoegaze")).toBeVisible();
  await page.goto("/character");
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
});

test("claim a free item in the store, then take it off and on in Edit Character", async ({
  page,
}) => {
  await devSignIn(page, { label: "e2e-store" });
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("button", { name: "More" })
    .click();
  await page.getByRole("dialog", { name: "More" }).getByRole("link", { name: /Store/ }).click();
  await expect(page.getByRole("heading", { name: "🛍️ The Drop" })).toBeVisible();

  // Shirts first. New accounts have no points, so only the free one can be had.
  await page.getByRole("button", { name: "Band Tee: ⭐ 100" }).click();
  await expect(page.getByText("Need 100 pts!")).toBeVisible();
  await page.getByRole("button", { name: "Black Tee: 🎁 Get Free" }).click();
  await expect(page.getByText("🎁 Black Tee claimed & equipped!")).toBeVisible();
  await expect(page.getByRole("button", { name: "Black Tee: ✓ Equipped" })).toBeVisible();

  // Edit Character: the top slot has it; tapping the owned item takes it off and puts it back.
  await page.goto("/edit-character");
  await page.getByRole("button", { name: "Top: Black Tee" }).click();
  const tee = page.getByRole("button", { name: "Black Tee", exact: true });
  await expect(tee).toHaveAttribute("aria-pressed", "true");
  await tee.click();
  await expect(page.getByText("Item removed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Top: empty" })).toBeVisible();
  await tee.click();
  await expect(page.getByText("✓ Black Tee equipped!")).toBeVisible();

  // A new look is saved with Save, back on the profile.
  await page.getByRole("button", { name: "🎨 Change Look" }).click();
  await page.getByRole("button", { name: "Curly" }).click();
  await page.getByRole("button", { name: "Save ✓" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.getByRole("button", { name: "🎽 Gear" }).click();
  await expect(page.getByText("Black Tee")).toBeVisible();
});

test("delete an account with its password", async ({ page }) => {
  const address = `e2e-delete-${Date.now()}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Username").fill(`Del_${Date.now().toString(36)}`);
  await page.getByLabel("Password").fill("delete me please");
  await page.getByRole("button", { name: "Create Account" }).click();
  await makeCharacter(page);

  await openSettings(page);
  await page.getByRole("button", { name: /Delete Account/ }).click();
  const dialog = page.getByRole("dialog", { name: "Delete Account?" });
  await expect(dialog).toBeVisible();

  // Cancel closes it; a wrong password is refused.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: /Delete Account/ }).click();
  await dialog.getByLabel("Password").fill("not my password");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog.getByText("That password is wrong")).toBeVisible();

  await dialog.getByLabel("Password").fill("delete me please");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Your account and everything in it were deleted.")).toBeVisible();

  // It's gone: signing in again is refused.
  await page.goto("/signin");
  await page.getByRole("textbox", { name: "Email or Username", exact: true }).fill(address);
  await page.getByRole("textbox", { name: "Password", exact: true }).fill("delete me please");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByText("Wrong email, username or password.")).toBeVisible();
});
