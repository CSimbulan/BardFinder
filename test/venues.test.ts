import { graphql, type ExecutionResult, type GraphQLObjectType } from "graphql";
import { describe, expect, it } from "vitest";
import { GET as getVenues } from "../src/app/api/venues/route";
import { addDays, torontoDay, torontoTime } from "../src/lib/toronto-time";
import type { MapVenueEntry } from "../src/lib/venues";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { normalizeElement, type OsmVenue } from "../src/server/venues/osm";
import { listMapVenues } from "../src/server/venues/queries";
import { SyncRefused, syncVenues } from "../src/server/venues/sync";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

const osm = (id: number, tags: Record<string, string>, lat: number, lon: number): OsmVenue =>
  normalizeElement({ type: "node", id, lat, lon, tags })!;

// The Horseshoe (v1 in the hand-picked list) as OpenStreetMap has it, plus two places it doesn't.
const HORSESHOE = osm(
  10,
  { amenity: "bar", name: "Horseshoe Tavern", opening_hours: "Mo-Su 12:00-02:00" },
  43.6491,
  -79.396,
);
const NEW_PUB = osm(20, { amenity: "pub", name: "New Pub" }, 43.7, -79.4);
const NEW_CLUB = osm(30, { amenity: "nightclub", name: "New Club" }, 43.71, -79.41);

async function gql<T = Record<string, unknown>>(
  source: string,
  variableValues?: Record<string, unknown>,
  userId: string | null = null,
): Promise<T> {
  const result = (await graphql({
    schema,
    source,
    variableValues,
    contextValue: createContext(userId),
  })) as ExecutionResult<T>;
  expect(result.errors).toBeUndefined();
  return result.data!;
}

describe("syncing venues from OpenStreetMap", () => {
  it("adds the hand-picked venues, merges OSM into them and adds new venues", async () => {
    const { plan, seeded } = await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    expect(seeded).toBe(33);
    expect(plan.matchedCurated.map((m) => m.id)).toEqual(["v1"]);
    expect(plan.creates.map((v) => v.id)).toEqual(["osm-node-20", "osm-node-30"]);

    const v1 = await db().venue.findUniqueOrThrow({ where: { id: "v1" } });
    // OSM's hours and link are added; the venue keeps its own name, phone, points and deal.
    expect(v1).toMatchObject({
      name: "The Horseshoe Tavern",
      phone: "(416) 598-4226",
      openingHours: "Mo-Su 12:00-02:00",
      osmType: "node",
      osmId: 10n,
      qrPoints: 25,
      isSupporter: true,
      source: "SEED",
    });
    expect(v1.specialOffers).toEqual(["10% off drinks for BardFinder users!"]);
    expect(v1.lastSyncedAt).not.toBeNull();

    const pub = await db().venue.findUniqueOrThrow({ where: { id: "osm-node-20" } });
    expect(pub).toMatchObject({ source: "OSM", venueType: "pub", active: true, qrPoints: null });
    // Every venue gets its own random QR secret.
    expect(pub.qrToken).toMatch(/^[a-f0-9]{32}$/);
    expect(pub.qrToken).not.toBe(v1.qrToken);
  });

  it("writes nothing on a second run with the same data", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    const before = await db().venue.findMany({ orderBy: { id: "asc" } });
    const { plan, seeded } = await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    expect(seeded).toBe(0);
    expect(plan.creates).toEqual([]);
    expect(plan.updates).toEqual([]);
    // Only the sync time moves.
    const after = await db().venue.findMany({ orderBy: { id: "asc" } });
    const withoutTimes = (rows: typeof before) =>
      rows.map((v) => ({ ...v, updatedAt: null, lastSyncedAt: null }));
    expect(withoutTimes(after)).toEqual(withoutTimes(before));
  });

  it("never overwrites what the app owns", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    await db().venue.update({
      where: { id: "osm-node-20" },
      data: { hidden: true, qrPoints: 40, hoursOverride: "Mo 10:00-12:00", isSupporter: true },
    });
    await syncVenues(db(), [HORSESHOE, { ...NEW_PUB, name: "Renamed Pub" }, NEW_CLUB]);
    expect(await db().venue.findUniqueOrThrow({ where: { id: "osm-node-20" } })).toMatchObject({
      name: "Renamed Pub",
      hidden: true,
      qrPoints: 40,
      hoursOverride: "Mo 10:00-12:00",
      isSupporter: true,
    });
  });

  it("hides a venue that left OSM, and brings it back when it returns", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    // (Forced: with only 3 venues, losing one counts as a suspicious drop.)
    await syncVenues(db(), [HORSESHOE, NEW_PUB], { force: true });
    const gone = await db().venue.findUniqueOrThrow({ where: { id: "osm-node-30" } });
    expect(gone.active).toBe(false);
    expect(gone.missingSince).not.toBeNull();
    expect((await listMapVenues(db())).map((v) => v.id)).not.toContain("osm-node-30");

    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    expect(await db().venue.findUniqueOrThrow({ where: { id: "osm-node-30" } })).toMatchObject({
      active: true,
      missingSince: null,
    });
  });

  it("refuses a sudden big drop unless forced, and never hides hand-picked venues", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    await expect(syncVenues(db(), [NEW_PUB])).rejects.toThrow(SyncRefused);
    expect(await db().venue.count({ where: { active: false } })).toBe(0);

    await syncVenues(db(), [NEW_PUB], { force: true });
    const hidden = await db().venue.findMany({ where: { active: false }, select: { id: true } });
    expect(hidden.map((v) => v.id)).toEqual(["osm-node-30"]);
  });

  it("refuses an empty list", async () => {
    await expect(syncVenues(db(), [])).rejects.toThrow(SyncRefused);
  });
});

describe("the map's venue list (GET /api/venues)", () => {
  it("lists visible venues in short form, with the owner's hours and the right points", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    await db().venue.update({ where: { id: "v1" }, data: { hoursOverride: "Tu 10:00-12:00" } });
    await db().venue.update({ where: { id: "osm-node-30" }, data: { hidden: true } });

    const res = await getVenues();
    expect(res.headers.get("Content-Type")).toBe("application/json");
    const body = (await res.json()) as { attribution: string; venues: MapVenueEntry[] };
    expect(body.attribution).toBe("© OpenStreetMap contributors");
    const ids = body.venues.map((v) => v.id);
    expect(ids).toHaveLength(34); // 33 hand-picked + New Pub (New Club is hidden)
    expect(ids.slice(0, 3)).toEqual(["osm-node-20", "v1", "v2"]);
    expect(ids.indexOf("v2")).toBeLessThan(ids.indexOf("v10"));

    const byId = new Map(body.venues.map((v) => [v.id, v]));
    expect(byId.get("v1")).toMatchObject({
      n: "The Horseshoe Tavern",
      pts: 25,
      oh: "Tu 10:00-12:00",
      sup: true,
    });
    expect(byId.get("osm-node-20")).toEqual({
      id: "osm-node-20",
      n: "New Pub",
      lat: 43.7,
      lng: -79.4,
      t: "pub",
      pts: 10,
    });
  });

  it("answers 304 while the list is unchanged, and a new tag once a venue changes", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB]);
    const first = await getVenues(new Request("http://test/api/venues"));
    // Browsers check every time; the CDN keeps a copy for a minute.
    expect(first.headers.get("Cache-Control")).toBe("public, no-cache");
    expect(first.headers.get("CDN-Cache-Control")).toBe(
      "public, s-maxage=60, stale-while-revalidate=60",
    );
    const etag = first.headers.get("ETag")!;
    expect(etag).toMatch(/^"[\w-]+"$/);

    const ask = (tags: string) =>
      getVenues(new Request("http://test/api/venues", { headers: { "If-None-Match": tags } }));
    const same = await ask(etag);
    expect(same.status).toBe(304);
    expect(await same.text()).toBe("");
    expect((await ask(`"other", W/${etag}`)).status).toBe(304);

    // An admin hides a venue: the old tag no longer matches, and the list comes back in full.
    await db().venue.update({ where: { id: "osm-node-20" }, data: { hidden: true } });
    const changed = await ask(etag);
    expect(changed.status).toBe(200);
    expect(changed.headers.get("ETag")).not.toBe(etag);
    const body = (await changed.json()) as { venues: MapVenueEntry[] };
    expect(body.venues.map((v) => v.id)).not.toContain("osm-node-20");
  });
});

describe("venue queries", () => {
  const VENUE = `query ($id: ID!) { venue(id: $id) { id name hours points specialOffers fromOpenStreetMap } }`;

  it("returns a venue's details, and null for a hidden or unknown one", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB, NEW_CLUB]);
    const { venue } = await gql<{ venue: unknown }>(VENUE, { id: "v1" });
    expect(venue).toEqual({
      id: "v1",
      name: "The Horseshoe Tavern",
      hours: "Mo-Su 12:00-02:00",
      points: 25,
      specialOffers: ["10% off drinks for BardFinder users!"],
      fromOpenStreetMap: true,
    });
    expect((await gql<{ venue: unknown }>(VENUE, { id: "v2" })).venue).toMatchObject({
      fromOpenStreetMap: false,
    });

    await db().venue.update({ where: { id: "v1" }, data: { hidden: true } });
    expect((await gql<{ venue: unknown }>(VENUE, { id: "v1" })).venue).toBeNull();
    expect((await gql<{ venue: unknown }>(VENUE, { id: "nope" })).venue).toBeNull();
  });

  it("never offers the QR secret, and shows the owner only as a player", () => {
    const fields = (schema.getType("Venue") as GraphQLObjectType).getFields();
    expect(Object.keys(fields)).not.toContain("qrToken");
    expect(Object.keys(fields)).not.toContain("ownerId");
    // The owner is their public player card (no email); sign-in details are admins only.
    expect(String(fields.owner!.type)).toBe("Player");
    expect(Object.keys((schema.getType("Player") as GraphQLObjectType).getFields())).not.toContain(
      "email",
    );
  });

  it("lists today's shows (Toronto's date) at visible venues, earliest first", async () => {
    await syncVenues(db(), [HORSESHOE, NEW_PUB]);
    await db().venue.update({ where: { id: "v3" }, data: { hidden: true } });
    const today = torontoDay();
    const show = (id: string, venueId: string, day: string, time: string, status = "ACTIVE") =>
      db().event.create({
        data: {
          id,
          source: "SAMPLE",
          externalId: id,
          title: id,
          artistName: id,
          venueId,
          startsAt: torontoTime(day, time),
          status: status as "ACTIVE",
        },
      });
    await show("late", "v1", today, "23:30");
    await show("early", "v2", today, "00:15");
    await show("yesterday", "v1", addDays(today, -1), "23:59");
    await show("tomorrow", "v1", addDays(today, 1), "00:00");
    await show("cancelled", "v1", today, "20:00", "CANCELLED");
    await show("hidden-venue", "v3", today, "20:00");

    const { eventsToday } = await gql<{ eventsToday: { id: string; venueId: string }[] }>(
      `{ eventsToday { id venueId } }`,
    );
    expect(eventsToday).toEqual([
      { id: "early", venueId: "v2" },
      { id: "late", venueId: "v1" },
    ]);
  });
});

describe("dev sign-in as an admin", () => {
  it("makes the account an admin when asked, and a regular user otherwise", async () => {
    const { uid } = await recordSignIn("Dev@Example.com", "dev", { admin: true });
    const isAdmin = async () =>
      (await gql<{ me: { isAdmin: boolean } }>(`{ me { isAdmin } }`, {}, uid)).me.isAdmin;
    expect(await isAdmin()).toBe(true);
    await recordSignIn("dev@example.com", "dev");
    expect(await isAdmin()).toBe(false);
  });
});
