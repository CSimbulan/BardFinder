import { expect, test, type Browser } from "@playwright/test";
import { devSignIn } from "./helpers";

// Artist profiles and lineups: a band makes its profile, an organiser invites it and adds
// themselves, another band asks with the invite code, and the show's page lists the running order.

async function player(browser: Browser, label: string, name: string, admin = false) {
  const page = await (await browser.newContext()).newPage();
  await devSignIn(page, { label, name, admin });
  return page;
}

test("bands join a show's lineup by invite and by code", async ({ browser }) => {
  test.setTimeout(120_000);
  // Chromium and Firefox share one database on CI: band names unique to this run keep the
  // artist search from finding the other browser's bands.
  const run = Math.random().toString(36).slice(2, 6);
  const testers = `The Lineup Testers ${run}`;
  const organisers = `Ann and the Organisers ${run}`;

  // Bob makes his band's profile, and fixes a link on the wrong site first.
  const bob = await player(browser, "bob", "Bob Bard");
  await bob.goto("/profile/artist");
  await bob.getByLabel("ARTIST / BAND NAME *").fill(testers);
  await bob.getByLabel("MAIN GENRE *").selectOption("punk");
  await bob.getByLabel("BIO (optional)").fill("Loud and on time.");
  await bob.getByLabel("SPOTIFY").fill("https://example.com/not-spotify");
  await bob.getByRole("button", { name: "Create Profile" }).click();
  await expect(bob.getByRole("main").getByRole("alert")).toHaveText(
    "Spotify links start with open.spotify.com/",
  );
  await bob.getByLabel("SPOTIFY").fill("open.spotify.com/artist/testers");
  await bob.getByRole("button", { name: "Create Profile" }).click();
  await expect(bob.getByRole("heading", { name: testers })).toBeVisible();
  await expect(bob.getByRole("link", { name: "Spotify" })).toHaveAttribute(
    "href",
    "https://open.spotify.com/artist/testers",
  );

  // Ann organises a show, makes her own profile, and builds the lineup. She's an admin, so the
  // show needs no venue's yes (events.spec.ts covers that).
  const ann = await player(browser, "ann", "Ann Bard", true);
  await ann.goto("/profile/artist");
  await ann.getByLabel("ARTIST / BAND NAME *").fill(organisers);
  await ann.getByRole("button", { name: "Create Profile" }).click();
  await expect(ann.getByRole("heading", { name: organisers })).toBeVisible();
  await ann.goto("/create-event");
  await ann.getByLabel("EVENT NAME *").fill("E2E Lineup Night");
  await ann.getByLabel("VENUE NAME *").fill("Horseshoe");
  await ann.getByRole("option", { name: /The Horseshoe Tavern/ }).click();
  await ann.getByRole("button", { name: "Create Event →" }).click();
  await expect(ann.getByText("Your event is live. Now invite bands to play.")).toBeVisible();
  await ann.getByRole("button", { name: "🎸 Invite Bands" }).click();
  await expect(ann).toHaveURL(/\/lineup$/);
  await expect(ann.getByRole("heading", { name: /RUNNING ORDER \(0\)/ })).toBeVisible();

  await ann.getByLabel("SEARCH BY NAME").fill(`lineup testers ${run}`);
  await ann.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(ann.getByText(`Invited ${testers}`)).toBeVisible();
  await expect(ann.getByRole("heading", { name: "WAITING FOR THEM (1)" })).toBeVisible();
  await ann.getByLabel("SEARCH BY NAME").fill(`organisers ${run}`);
  await ann.getByRole("button", { name: "Add Me" }).click();
  await expect(ann.getByRole("heading", { name: /RUNNING ORDER \(1\)/ })).toBeVisible();
  await ann.getByRole("button", { name: "Get Invite Code" }).click();
  const code = ann.getByTestId("lineup-invite-code");
  await expect(code).toHaveText(/^[A-Z0-9]{6}$/);
  const inviteCode = (await code.textContent())!;

  // Bob accepts the invite.
  await bob.reload();
  const invites = bob.getByRole("region", { name: /INVITES/ });
  await expect(invites.getByText("E2E Lineup Night")).toBeVisible();
  await invites.getByRole("button", { name: "Accept" }).click();
  await expect(bob.getByText("You're on the lineup for E2E Lineup Night! 🎸")).toBeVisible();
  await expect(bob.getByRole("heading", { name: "🎤 MY SHOWS (1)" })).toBeVisible();

  // Cat asks with the code; Ann approves.
  const cat = await player(browser, "cat", "Cat Bard");
  await cat.goto("/profile/artist");
  await cat.getByLabel("ARTIST / BAND NAME *").fill("Cat Scratch Fever Dream");
  await cat.getByRole("button", { name: "Create Profile" }).click();
  await cat.getByLabel("Invite code").fill("ZZZZZZ");
  await cat.getByRole("button", { name: "Find" }).click();
  await expect(cat.getByText("No upcoming show has that code.")).toBeVisible();
  await cat.getByLabel("Invite code").fill(inviteCode.toLowerCase());
  await cat.getByRole("button", { name: "Find" }).click();
  await cat.getByRole("button", { name: "Ask to Join" }).click();
  await expect(
    cat.getByText("Asked to join E2E Lineup Night. The organiser decides."),
  ).toBeVisible();
  await expect(cat.getByRole("heading", { name: "WAITING FOR ORGANISERS" })).toBeVisible();

  await ann.reload();
  const asking = ann.getByRole("region", { name: /ASKING TO JOIN/ });
  await asking.getByRole("button", { name: "Approve" }).click();
  await expect(ann.getByText("Cat Scratch Fever Dream is on the lineup")).toBeVisible();
  await expect(ann.getByRole("heading", { name: /RUNNING ORDER \(3\)/ })).toBeVisible();

  // Cat goes on first, at 9:30 for 30 minutes.
  await ann.getByRole("button", { name: "Move Cat Scratch Fever Dream earlier" }).click();
  await ann.getByRole("button", { name: "Move Cat Scratch Fever Dream earlier" }).click();
  const order = ann.getByRole("region", { name: /RUNNING ORDER/ }).getByRole("listitem");
  await expect(order.first()).toContainText("Cat Scratch Fever Dream");
  await order.first().getByRole("button", { name: "🕐 Set Time" }).click();
  await order.first().getByLabel("SET TIME").fill("21:30");
  await order.first().getByLabel("MINUTES").fill("30");
  // Sets have to fit between doors (7 pm) and the end (11 pm).
  await expect(order.first()).toContainText("Sets run between 7:00 PM and 11:00 PM");
  await order.first().getByRole("button", { name: "Save" }).click();
  await expect(order.first()).toContainText("9:30 PM · 30 min");

  // Everyone sees the running order on the show's page, linking to each band.
  await bob.goto(ann.url().replace(/\/lineup$/, ""));
  const lineup = bob.getByRole("region", { name: "🎸 LINEUP" });
  await expect(lineup.getByRole("listitem")).toHaveText([
    /Cat Scratch Fever Dream\s*9:30 PM · 30 min/,
    new RegExp(organisers),
    new RegExp(testers),
  ]);
  await expect(bob.getByRole("link", { name: "🎸 Manage Lineup" })).toBeHidden();
  await lineup.getByRole("link", { name: testers }).click();
  await expect(bob.getByRole("heading", { name: testers })).toBeVisible();
  await expect(bob.getByText("Loud and on time.")).toBeVisible();
  await expect(bob.getByText("UPCOMING SHOWS (1)")).toBeVisible();
});
