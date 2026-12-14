import { expect, test, type Page } from "@playwright/test";
import { devSignIn } from "./helpers";

// Pop-ups and house shows are one-off events: only their host puts on the show, at the price
// they posted. The host edits it without a price to set, sees the price on the lineup page, and
// nobody else can pick the spot in Create Event.

/** Runs a GraphQL request as the page's signed-in player, failing the test on an error. */
async function api(page: Page, query: string, variables: Record<string, unknown> = {}) {
  const result = await page.evaluate(
    async ({ query, variables }) => {
      const response = await fetch("/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query, variables }),
      });
      return response.json();
    },
    { query, variables },
  );
  expect(result.errors).toBeUndefined();
  return result.data;
}

/** Tomorrow's date in Toronto, "YYYY-MM-DD". */
const tomorrow = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(
    new Date(Date.now() + 24 * 3_600_000),
  );

test("only a one-off's host puts on its show, at the one-off's price", async ({ browser }) => {
  test.setTimeout(120_000);
  // Chromium and Firefox share one database on CI: a name unique to this run.
  const name = `E2E Basement ${Math.random().toString(36).slice(2, 6)}`;

  // A player posts a pay-what-you-can house show, and an admin approves it.
  const host = await (await browser.newContext()).newPage();
  await devSignIn(host, { label: "host" });
  const { submitVenue } = await api(
    host,
    `mutation ($input: VenueSubmissionInput!) { submitVenue(input: $input) { id } }`,
    {
      input: {
        venueType: "house_show",
        name,
        description: "Folk in the basement.",
        address: "Ossington & Dundas",
        latitude: 43.65123,
        longitude: -79.42456,
        eventDate: tomorrow(),
        capacity: 40,
        socialLink: "https://instagram.com/p/abc123",
        startTime: "20:00",
        endTime: "23:00",
        genre: "folk",
        admission: "PWYC",
        ageLimit: "ALL_AGES",
        directions: "Side door",
        confirmHouseRules: true,
        confirmAccurate: true,
        confirmAdult: true,
        confirmPermission: true,
      },
    },
  );
  const admin = await (await browser.newContext()).newPage();
  await devSignIn(admin, { label: "admin", admin: true });
  await api(
    admin,
    `mutation ($id: ID!) { reviewVenueSubmission(id: $id, approve: true) { id status } }`,
    { id: submitVenue.id },
  );
  const { myCreatedEvents } = await api(host, `{ myCreatedEvents { id title } }`);
  const show = myCreatedEvents.find((e: { title: string }) => e.title === name);
  expect(show).toBeDefined();

  // Editing it: the spot and the price are shown, not asked.
  await host.goto(`/event/${show.id}/edit`);
  await expect(host.getByLabel("VENUE NAME *")).toHaveValue(name);
  await expect(host.getByLabel("VENUE NAME *")).not.toBeEditable();
  await expect(host.getByLabel("PRICE", { exact: true })).toHaveValue("Pay what you can");
  await expect(host.getByLabel("ADMISSION *")).toHaveCount(0);
  await expect(host.getByLabel("TICKET LINK")).toHaveCount(0);
  await host.getByLabel("DESCRIPTION").fill("Folk in the basement. Bring a cushion.");
  await host.getByRole("button", { name: "Save Changes" }).click();
  await expect(host.getByText("Changes saved ✓")).toBeVisible();
  await expect(host.getByText("Pay what you can").first()).toBeVisible();

  // The lineup page, where the host invites the bands, shows the one-off's price too.
  await host.goto(`/event/${show.id}/lineup`);
  await expect(host.getByText(/· Pay what you can ·/)).toBeVisible();
  await expect(host.getByRole("heading", { name: "INVITE CODE" })).toBeVisible();

  // Someone else can't pick the spot to put on their own show, though it's on the map.
  const ann = await (await browser.newContext()).newPage();
  await devSignIn(ann, { label: "ann" });
  const onMap = await ann.evaluate(async (name) => {
    const body = await (await fetch("/api/venues")).text();
    return body.includes(name);
  }, name);
  expect(onMap).toBe(true);
  await ann.goto("/create-event");
  await ann.getByLabel("VENUE NAME *").fill(name);
  await expect(ann.getByText("No venues found")).toBeVisible();
});
