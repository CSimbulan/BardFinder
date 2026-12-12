import { expect, test, type Page } from "@playwright/test";

/** A new account lands on the character wizard: name the bard, keep the default look, go in. */
export async function makeCharacter(page: Page, name = "E2E Bard") {
  await expect(page.getByRole("heading", { name: "Name Your Bard" })).toBeVisible();
  await page.getByRole("textbox", { name: /display name/ }).fill(name);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Customize Your Look" })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: /jazz/i }).click();
  await page.getByRole("button", { name: /Enter BardFinder/ }).click();
  await skipTutorial(page);
}

/** A new player's first visit to the map opens the welcome tutorial: skip it. */
export async function skipTutorial(page: Page) {
  const tutorial = page.getByRole("dialog", { name: "Find Live Music Tonight" });
  await tutorial.getByRole("button", { name: "Skip" }).click();
  await expect(tutorial).toBeHidden();
  await expect(page.getByRole("button", { name: /Overview/ })).toBeVisible();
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
  await expect(page.getByRole("button", { name: /Overview/ })).toBeVisible();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByRole("dialog", { name: "More" })
    .getByRole("link", { name: /Settings/ })
    .click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
}

/**
 * Skips a test that needs the map drawn when it runs in Firefox: CI's headless Firefox has no
 * WebGL2, so the map shows its "can't draw the map" message instead. Chromium runs these.
 */
export function skipInFirefox() {
  test.skip(
    test.info().project.name === "firefox",
    "CI's headless Firefox can't draw the WebGL map; Chromium runs this test",
  );
}
