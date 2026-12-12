import { expect, test, type Browser } from "@playwright/test";
import { devSignIn, skipInFirefox } from "./helpers";

// Friends (add by code, accept, a friend's profile, remove) and busker pins (go live, a bad tip
// link, someone else spotting them, ending the set). Locations are faked.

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

test("players add each other by friend code and see each other's profile", async ({ browser }) => {
  test.setTimeout(90_000);
  const bob = await player(browser, "Bob Bard");
  await bob.goto("/friends");
  await expect(bob.getByTestId("my-friend-code")).toHaveText(/^[A-Z0-9]{6}$/);
  const code = (await bob.getByTestId("my-friend-code").textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  const ann = await player(browser, "Ann Bard");
  await ann.goto("/friends");
  await expect(ann.getByText("No friends yet")).toBeVisible();
  // A code nobody has, then Bob's.
  await ann.getByLabel("ADD FRIEND BY CODE").fill("ZZZZZZ");
  await ann.getByRole("button", { name: "Find" }).click();
  await expect(ann.getByText("No player has that code.")).toBeVisible();
  await ann.getByLabel("ADD FRIEND BY CODE").fill(code.toLowerCase());
  await ann.getByRole("button", { name: "Find" }).click();
  await expect(ann.getByText("Bob Bard")).toBeVisible();
  await ann.getByRole("button", { name: "+ Add" }).click();
  await expect(ann.getByText("Friend request sent to Bob Bard! 🎵")).toBeVisible();
  await expect(ann.getByText("Request Sent", { exact: true })).toBeVisible();

  // Bob accepts.
  await bob.reload();
  await bob.getByRole("tab", { name: "Requests (1)" }).click();
  await expect(bob.getByText("wants to be friends")).toBeVisible();
  await bob.getByRole("button", { name: "Accept" }).click();
  await expect(bob.getByText("You and Ann Bard are friends! 🎵")).toBeVisible();
  await bob.getByRole("tab", { name: "Friends (1)" }).click();
  await expect(bob.getByText("Not going to any shows yet")).toBeVisible();

  // Her profile: trophies and shows, and Remove Friend asks first.
  await bob.getByRole("link", { name: "Ann Bard" }).click();
  await expect(bob.getByRole("heading", { name: "TROPHIES" })).toBeVisible();
  await expect(bob.getByText("Ann Bard isn't going to any upcoming shows yet.")).toBeVisible();
  await bob.getByRole("button", { name: "Remove Friend" }).click();
  const confirm = bob.getByRole("dialog", { name: "Remove Ann Bard?" });
  await confirm.getByRole("button", { name: "Keep Friend" }).click();
  await expect(confirm).toBeHidden();
  await bob.getByRole("button", { name: "Remove Friend" }).click();
  await confirm.getByRole("button", { name: "Remove" }).click();
  await expect(bob.getByText("No friends yet")).toBeVisible();

  // She no longer has him as a friend.
  await ann.reload();
  await expect(ann.getByText("No friends yet")).toBeVisible();
});

test("a busker goes live, someone spots them, and they end their set", async ({ browser }) => {
  skipInFirefox();
  test.setTimeout(90_000);
  const maria = await player(browser, "Maria Busker");
  await maria.getByRole("button", { name: "Live Music Nearby" }).click();
  const post = maria.getByRole("dialog", { name: "Live Music Nearby" });
  await post.getByRole("button", { name: /I'm a Busker/ }).click();
  const details = maria.getByRole("dialog", { name: "Your Performance" });
  await expect(details.getByLabel("YOUR NAME / STAGE NAME")).toHaveValue("Maria Busker");
  await details.getByRole("button", { name: "folk" }).click();
  // A tip link that isn't on a tip site is refused.
  await details.getByLabel("TIP LINK (optional)").fill("example.com/pay-me");
  await details.getByRole("button", { name: "Go Live on the Map" }).click();
  await expect(details.getByRole("alert")).toContainText("Use a PayPal.me, Ko-fi");
  await details.getByLabel("TIP LINK (optional)").fill("ko-fi.com/maria");
  await details.getByRole("button", { name: "1 h" }).click();
  await details.getByRole("button", { name: "Go Live on the Map" }).click();
  const live = maria.getByRole("dialog", { name: "You're Live!" });
  await expect(live.getByText(/on the map for 1 hour/)).toBeVisible();
  await live.getByRole("button", { name: "Done" }).click();

  // Ann sees her on the map, can tip her, and adds her sighting.
  const ann = await player(browser, "Ann Fan");
  await ann.getByTitle("Maria Busker").click();
  const sheet = ann.getByRole("dialog", { name: "Maria Busker" });
  await expect(sheet.getByRole("link", { name: "Tip Maria Busker on Ko-fi" })).toHaveAttribute(
    "href",
    "https://ko-fi.com/maria",
  );
  await sheet.getByRole("button", { name: "I See Them Too" }).click();
  await expect(sheet.getByText("Thanks! Your sighting was added.")).toBeVisible();
  await expect(sheet.getByText("✓ You spotted them")).toBeVisible();
  await expect(sheet.getByText(/seen by 1/)).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();

  // Maria ends her set; the pin goes.
  await maria.getByTitle("Maria Busker").click();
  await maria
    .getByRole("dialog", { name: "Maria Busker" })
    .getByRole("button", { name: "End My Set" })
    .click();
  await expect(maria.getByTitle("Maria Busker")).toBeHidden();
  await ann.reload();
  await expect(ann.getByRole("button", { name: "Live Music Nearby" })).toBeVisible();
  await expect(ann.getByTitle("Maria Busker")).toBeHidden();
});
