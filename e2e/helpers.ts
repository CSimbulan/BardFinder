import { expect, type Page } from "@playwright/test";

/** A new account lands on the character wizard: name the bard, keep the default look, go in. */
export async function makeCharacter(page: Page, name = "E2E Bard") {
  await expect(page.getByRole("heading", { name: "Name Your Bard" })).toBeVisible();
  await page.getByRole("textbox", { name: /display name/ }).fill(name);
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(page.getByRole("heading", { name: "Customize Your Look" })).toBeVisible();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: /jazz/i }).click();
  await page.getByRole("button", { name: /Enter BardFinder/ }).click();
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
}

/** A new dev sign-in account with its character made, on the map. */
export async function devSignIn(
  page: Page,
  { admin = false, label = "e2e", name = "E2E Bard" } = {},
) {
  await page.goto("/signin");
  await page.getByLabel("Dev Email").fill(`${label}-${Date.now()}@example.test`);
  if (admin) await page.getByLabel("Sign in as an admin").check();
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await makeCharacter(page, name);
}

/** From the map, More → Settings. */
export async function openSettings(page: Page) {
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("button", { name: "More" })
    .click();
  await page
    .getByRole("dialog", { name: "More" })
    .getByRole("link", { name: /Settings/ })
    .click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
}
