import { expect, test, type Browser, type Page } from "@playwright/test";
import { devSignIn, openSettings, skipInFirefox } from "./helpers";

// Sharing your location: off by default, on for a set time, seen only by the friends you choose
// (never strangers), with a banner on the map and Stop Sharing. Locations are faked.

// Yonge-Dundas Square: downtown, but not inside a venue.
const SQUARE = { latitude: 43.6561, longitude: -79.3802 };

async function player(browser: Browser, name: string) {
  const context = await browser.newContext({
    geolocation: SQUARE,
    permissions: ["geolocation"],
  });
  const page = await context.newPage();
  await devSignIn(page, { label: name.toLowerCase().split(" ")[0], name });
  return page;
}

/** `from` sends a friend request by code and `to` accepts it. */
async function befriend(from: Page, to: Page, toName: string) {
  await to.goto("/friends");
  await expect(to.getByTestId("my-friend-code")).toHaveText(/^[A-Z0-9]{6}$/);
  const code = (await to.getByTestId("my-friend-code").textContent())!.trim();
  await from.goto("/friends");
  await from.getByLabel("ADD FRIEND BY CODE").fill(code);
  await from.getByRole("button", { name: "Find" }).click();
  await expect(from.getByText(toName)).toBeVisible();
  await from.getByRole("button", { name: "+ Add" }).click();
  await expect(from.getByText("Request Sent", { exact: true })).toBeVisible();
  await to.reload();
  await to.getByRole("tab", { name: "Requests (1)" }).click();
  await to.getByRole("button", { name: "Accept" }).click();
  await expect(to.getByText(/are friends!/)).toBeVisible();
}

const annOnMap = (page: Page) => page.getByTitle("Ann Bard (sharing their location)");

test("only the friends you choose see your location, and only for the time you pick", async ({
  browser,
}) => {
  skipInFirefox();
  test.setTimeout(150_000);
  const ann = await player(browser, "Ann Bard");
  const bob = await player(browser, "Bob Bard");
  const cat = await player(browser, "Cat Bard");
  await befriend(ann, bob, "Bob Bard");

  // Off by default, and the page says who it hides you from.
  await ann.goto("/");
  await openSettings(ann);
  const share = ann.getByRole("switch", { name: /Share My Location/ });
  await expect(share).toHaveAttribute("aria-checked", "false");
  await expect(share).toContainText("Off: hidden from other players and friends");
  await expect(ann.getByText(/never other players or BardFinder admins/)).toBeVisible();

  // Share for 15 minutes with all friends.
  await ann.getByRole("button", { name: "15 Min" }).click();
  await share.click();
  await expect(share).toHaveAttribute("aria-checked", "true");
  await expect(share).toContainText(/On until .+: 1 friend sees you on the map/);

  // The map shows Ann that she's sharing, and sends her position.
  await ann.goto("/");
  const banner = ann.getByRole("status").filter({ hasText: "Sharing location" });
  await expect(banner).toContainText(/1 friend · 1[45] min left/);

  // Her friend sees her; a stranger doesn't.
  await bob.goto("/");
  await expect(annOnMap(bob)).toBeAttached({ timeout: 20_000 });
  await cat.goto("/");
  await expect(cat.getByRole("button", { name: /Overview/ })).toBeVisible();
  await expect(annOnMap(cat)).toHaveCount(0);

  // Only friends she picks, and she picks nobody: Bob no longer sees her.
  await openSettings(ann);
  await ann.getByRole("button", { name: "Only Friends I Pick" }).click();
  const bobBox = ann.getByRole("checkbox", { name: "Bob Bard" });
  await expect(bobBox).not.toBeChecked();
  await expect(share).toContainText("0 friends see you");
  await bob.reload();
  await expect(bob.getByRole("button", { name: /Overview/ })).toBeVisible();
  await expect(annOnMap(bob)).toHaveCount(0);

  // She picks Bob: he sees her again.
  await bobBox.check();
  await expect(share).toContainText("1 friend sees you");
  await bob.reload();
  await expect(annOnMap(bob)).toBeAttached({ timeout: 20_000 });

  // Stop Sharing on the map: the banner goes and so does she, from Bob's map.
  await ann.goto("/");
  await banner.getByRole("button", { name: "Stop Sharing" }).click();
  await expect(banner).toBeHidden();
  await bob.reload();
  await expect(bob.getByRole("button", { name: /Overview/ })).toBeVisible();
  await expect(annOnMap(bob)).toHaveCount(0);
  await openSettings(ann);
  await expect(share).toHaveAttribute("aria-checked", "false");
});
