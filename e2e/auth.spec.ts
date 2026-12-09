import { expect, test, type Page } from "@playwright/test";

// Email-and-password accounts on dev:local: emails aren't sent, and the dev-only
// /api/dev/last-email endpoint hands back the last one so the test can follow its link.

/** The link to `path` in the last email sent to `email`. */
async function emailedLink(page: Page, email: string, path: string): Promise<string> {
  const res = await page.request.get(`/api/dev/last-email?to=${encodeURIComponent(email)}`);
  expect(res.ok()).toBe(true);
  const { text } = (await res.json()) as { text: string };
  const link = new RegExp(`https?://\\S+${path}\\?token=[\\w%-]+`).exec(text)?.[0];
  expect(link).toBeTruthy();
  return link!;
}

const email = (label: string) => `e2e-${label}-${Date.now()}@example.test`;
/** A fresh username (at most 20 characters). */
const username = (label: string) => `${label}_${Date.now().toString(36)}`;

/** Signed in, the map opens; the Profile tab has the player's page with Sign Out (for now). */
async function openProfile(page: Page) {
  await expect(page.getByRole("button", { name: /OVERVIEW/ })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Profile" })
    .click();
  await expect(page.getByRole("heading", { name: "Hey, Music Explorer" })).toBeVisible();
}

test("sign up, confirm the email, sign out and sign in with the username", async ({ page }) => {
  const address = email("signup");
  const name = username("Signup");
  const password = "correct horse battery";

  await page.goto("/");
  await page.getByRole("link", { name: "Create Account — It's Free" }).click();
  await expect(page.getByRole("heading", { name: "Create Account" })).toBeVisible();
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Username").fill(name);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create Account" }).click();

  // Signed in straight away, with a fresh profile and the banner asking to confirm.
  await expect(page.getByText(`we sent a link to ${address}`)).toBeVisible();
  await openProfile(page);
  await expect(page.getByText(`${name} · ${address}`)).toBeVisible();
  await expect(page.getByText("Level", { exact: true })).toBeVisible();

  await page.goto(await emailedLink(page, address, "/verify-email"));
  await expect(page.getByRole("heading", { name: "Email Confirmed" })).toBeVisible();
  await page.getByRole("link", { name: "Open BardFinder" }).click();
  await openProfile(page);
  await expect(page.getByText("Confirm your email")).toHaveCount(0);

  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page.getByRole("link", { name: "Sign In", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Sign In", exact: true }).click();

  // A wrong password is refused; the right one signs in, with the username in any case.
  const login = page.getByRole("textbox", { name: "Email or Username", exact: true });
  await login.fill(address);
  await page.getByRole("textbox", { name: "Password", exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByText("Wrong email, username or password.")).toBeVisible();
  // What was typed stays filled in for the next try.
  await expect(login).toHaveValue(address);
  await login.fill(name.toLowerCase());
  await page.getByRole("textbox", { name: "Password", exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await openProfile(page);
});

test("sign-up says when a username is taken, and keeps what was typed", async ({ page }) => {
  const name = username("Taken");
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email("taken1"));
  await page.getByLabel("Username").fill(name);
  await page.getByLabel("Password").fill("correct horse");
  await page.getByRole("button", { name: "Create Account" }).click();
  await openProfile(page);
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page.getByRole("link", { name: "Sign In", exact: true })).toBeVisible();

  const second = email("taken2");
  await page.goto("/signup");
  await page.getByLabel("Email").fill(second);
  await page.getByLabel("Username").fill(name.toUpperCase());
  await page.getByLabel("Password").fill("correct horse");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByText("That username is taken. Try another.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(second);
  await expect(page.getByLabel("Username")).toHaveValue(name.toUpperCase());
});

test("forgotten password: reset by email, then change it", async ({ page }) => {
  const address = email("reset");

  await page.goto("/signup");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Username").fill(username("Reset"));
  await page.getByLabel("Password").fill("first password");
  await page.getByRole("button", { name: "Create Account" }).click();
  await openProfile(page);
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page.getByRole("link", { name: "Sign In", exact: true })).toBeVisible();

  await page.goto("/signin");
  await page.getByRole("link", { name: "Forgot Password?" }).click();
  // Wait for the new page: until then the sign-in page's Email field is still there.
  await expect(page.getByRole("heading", { name: "Reset Password" })).toBeVisible();
  await page.getByLabel("Email").fill(address);
  await page.getByRole("button", { name: "Send Reset Link" }).click();
  await expect(page.getByText("If an account uses that email")).toBeVisible();

  await page.goto(await emailedLink(page, address, "/reset-password"));
  await page.getByLabel("New Password").fill("second password");
  await page.getByRole("button", { name: "Save Password" }).click();
  // Signed in with the new password; the link confirmed the email too.
  await openProfile(page);
  await expect(page.getByText("Confirm your email")).toHaveCount(0);

  await page.getByLabel("Current Password").fill("second password");
  await page.getByLabel("New Password").fill("third password");
  await page.getByRole("button", { name: "Save Password" }).click();
  await expect(page.getByText("Password saved.")).toBeVisible();
});

test("dev sign-in goes back to the page in ?next=", async ({ page }) => {
  await page.goto("/signin?next=/privacy");
  await page.getByLabel("Dev Email").fill(email("dev"));
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/privacy$/);
  await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
});
