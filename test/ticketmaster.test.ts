import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../src/server/db/client";
import { seedHandPickedVenues } from "../src/server/db/seed";
import {
  importTicketmasterEvents,
  ImportRefused,
  matchVenue,
  type DuplicatePolicy,
} from "../src/server/events/import";
import {
  mapTicketmasterEvent,
  type ImportedEvent,
  type SavedTicketmaster,
} from "../src/server/events/ticketmaster";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// The Ticketmaster import against a throwaway Postgres, with the made-up sample in
// prisma/seed/ticketmaster-sample.json (fetched "2026-12-09T15:00:00Z").

const NOW = new Date("2026-12-09T15:00:00Z");
const DAY = 86_400_000;
const sample = JSON.parse(
  readFileSync("prisma/seed/ticketmaster-sample.json", "utf8"),
) as SavedTicketmaster;
/** The sample's events that map (8 of 10: one has no time yet, one no venue location). */
const imported = (): ImportedEvent[] =>
  sample.events.flatMap((e) => {
    const m = mapTicketmasterEvent(e);
    return "event" in m ? [m.event] : [];
  });
const only = (ids: string[]) => imported().filter((e) => ids.includes(e.externalId));
const tmEvent = (externalId: string) =>
  db().event.findUniqueOrThrow({
    where: { source_externalId: { source: "TICKETMASTER", externalId } },
  });

beforeEach(async () => {
  await seedHandPickedVenues(db());
  // Two OpenStreetMap venues the sample plays at.
  await db().venue.createMany({
    data: [
      {
        id: "osm-node-380036501",
        name: "Phoenix Concert Theatre",
        latitude: 43.664606,
        longitude: -79.373937,
        venueType: "theater",
        source: "OSM",
      },
      {
        id: "osm-node-278295625",
        name: "Rebel",
        latitude: 43.640781,
        longitude: -79.354973,
        venueType: "club",
        source: "OSM",
      },
    ],
  });
});

describe("importing Ticketmaster events", () => {
  it("matches venues we have, adds the others, and saves the events", async () => {
    expect(imported()).toHaveLength(8);
    const result = await importTicketmasterEvents(db(), imported(), { now: NOW });
    expect(result.created).toBe(8);
    expect(Object.fromEntries(result.venuesMatched)).toEqual({
      "Horseshoe Tavern": "v1",
      "Massey Hall": "v2",
      "The Danforth Music Hall": "v7",
      "Phoenix Concert Theatre": "osm-node-380036501",
      REBEL: "osm-node-278295625",
      HISTORY: "v10",
    });
    expect(result.venuesCreated).toEqual(["tm-KovZpZAtest03 Scotiabank Arena"]);
    const arena = await db().venue.findUniqueOrThrow({ where: { id: "tm-KovZpZAtest03" } });
    expect(arena).toMatchObject({
      source: "TICKETMASTER",
      venueType: "music_venue",
      address: "40 Bay St.",
      active: true,
    });

    expect(await tmEvent("vvG1sample01")).toMatchObject({
      venueId: "v1",
      title: "Northern Static",
      status: "ACTIVE",
      priceMinCents: 2500,
      lastSeenAt: NOW,
    });
    expect((await tmEvent("vvG1sample04")).status).toBe("CANCELLED");
    expect((await tmEvent("vvG1sample08")).status).toBe("CANCELLED"); // postponed
  });

  it("changes nothing when run again with the same events", async () => {
    await importTicketmasterEvents(db(), imported(), { now: NOW });
    const again = await importTicketmasterEvents(db(), imported(), {
      now: new Date(NOW.getTime() + 3600_000),
    });
    expect(again).toMatchObject({ created: 0, updated: 0, unchanged: 8, removed: 0 });
    expect(again.venuesCreated).toEqual([]);
    expect(await db().venue.count({ where: { source: "TICKETMASTER" } })).toBe(1);
  });

  it("follows Ticketmaster's changes, but never undoes an admin's Hide", async () => {
    await importTicketmasterEvents(db(), imported(), { now: NOW });
    await db().event.update({
      where: { id: (await tmEvent("vvG1sample02")).id },
      data: { status: "HIDDEN" },
    });

    const changed = imported().map((e) =>
      e.externalId === "vvG1sample01"
        ? {
            ...e,
            startsAt: new Date(e.startsAt.getTime() + 3600_000),
            status: "CANCELLED" as const,
          }
        : e.externalId === "vvG1sample08"
          ? { ...e, status: "ACTIVE" as const } // back on after being postponed
          : e,
    );
    const result = await importTicketmasterEvents(db(), changed, { now: NOW });
    expect(result.updated).toBe(2);
    expect(await tmEvent("vvG1sample01")).toMatchObject({
      status: "CANCELLED",
      startsAt: new Date("2026-12-10T03:00:00Z"),
    });
    expect((await tmEvent("vvG1sample08")).status).toBe("ACTIVE");
    expect((await tmEvent("vvG1sample02")).status).toBe("HIDDEN");
  });

  it("takes down upcoming shows it hasn't seen for 3 days, and brings them back", async () => {
    await importTicketmasterEvents(db(), imported(), { now: NOW });
    const later = new Date(NOW.getTime() + 4 * DAY); // Dec 13: only sample06 and 09 are ahead
    const withoutEcho = imported().filter((e) => e.externalId !== "vvG1sample06");
    const result = await importTicketmasterEvents(db(), withoutEcho, { now: later });
    expect(result.removed).toBe(1);
    expect((await tmEvent("vvG1sample06")).status).toBe("REMOVED");
    // Shows already past are left as they were.
    expect((await tmEvent("vvG1sample01")).status).toBe("ACTIVE");

    await importTicketmasterEvents(db(), imported(), { now: later });
    expect((await tmEvent("vvG1sample06")).status).toBe("ACTIVE");
  });

  it("only takes down shows within the dates it searched", async () => {
    await importTicketmasterEvents(db(), imported(), { now: NOW });
    const later = new Date(NOW.getTime() + 4 * DAY);
    await importTicketmasterEvents(db(), only(["vvG1sample09"]), {
      now: later,
      windowEnd: new Date("2026-12-14T00:00:00Z"),
    });
    expect((await tmEvent("vvG1sample06")).status).toBe("ACTIVE");
  });

  it("refuses an empty list rather than taking everything down", async () => {
    await expect(importTicketmasterEvents(db(), [], { now: NOW })).rejects.toThrow(ImportRefused);
  });
});

describe("shows someone already posted", () => {
  /** Ann's post of the Horseshoe show on the same night. */
  const post = () =>
    db().event.create({
      data: {
        source: "USER",
        title: "Northern Static Live",
        artistName: "Northern Static",
        venueId: "v1",
        startsAt: new Date("2026-12-10T01:30:00Z"),
        genres: ["rock"],
      },
    });
  const run = (duplicates: DuplicatePolicy) =>
    importTicketmasterEvents(db(), imported(), { now: NOW, duplicates });

  it("keep both: imports it too, and reports the pair", async () => {
    const mine = await post();
    const result = await run("keep-both");
    expect(result.duplicates).toEqual([
      {
        imported: "vvG1sample01 Northern Static",
        userEvent: `${mine.id} Northern Static Live`,
        venueId: "v1",
        day: "2026-12-09",
      },
    ]);
    expect((await tmEvent("vvG1sample01")).status).toBe("ACTIVE");
    expect((await db().event.findUniqueOrThrow({ where: { id: mine.id } })).status).toBe("ACTIVE");
  });

  it("skip imported: leaves Ticketmaster's copy out, or takes it down", async () => {
    await run("keep-both");
    await post();
    await run("skip-imported");
    expect((await tmEvent("vvG1sample01")).status).toBe("REMOVED");

    await db().event.deleteMany({ where: { source: "TICKETMASTER" } });
    await run("skip-imported");
    expect(
      await db().event.count({ where: { source: "TICKETMASTER", externalId: "vvG1sample01" } }),
    ).toBe(0);
  });

  it("hide the user's: imports it and hides the post", async () => {
    const mine = await post();
    await run("hide-user-event");
    expect((await tmEvent("vvG1sample01")).status).toBe("ACTIVE");
    expect((await db().event.findUniqueOrThrow({ where: { id: mine.id } })).status).toBe("HIDDEN");
  });

  it("doesn't count a different show at the venue that night", async () => {
    await db().event.create({
      data: {
        source: "USER",
        title: "Open Mic",
        artistName: "Various",
        venueId: "v1",
        startsAt: new Date("2026-12-09T23:00:00Z"),
      },
    });
    expect((await run("keep-both")).duplicates).toEqual([]);
  });
});

describe("matching venues", () => {
  const horseshoe = {
    id: "v1",
    name: "The Horseshoe Tavern",
    latitude: 43.6490702,
    longitude: -79.3958951,
  };
  const venue = (name: string, latitude: number, longitude: number) => ({
    externalId: "X",
    name,
    latitude,
    longitude,
    address: null,
  });

  it("needs the same name close by", () => {
    expect(matchVenue(venue("Horseshoe Tavern", 43.6491, -79.3959), [horseshoe])).toBe(horseshoe);
    // Same name, 600 m away: a different place.
    expect(matchVenue(venue("Horseshoe Tavern", 43.6545, -79.3959), [horseshoe])).toBeNull();
    // Next door, different name.
    expect(matchVenue(venue("Black Bull", 43.6491, -79.3959), [horseshoe])).toBeNull();
  });

  it("prefers the venue made from the same Ticketmaster venue before", () => {
    const own = { id: "tm-X", name: "Horseshoe", latitude: 43.6491, longitude: -79.3959 };
    expect(matchVenue(venue("Horseshoe Tavern", 43.6491, -79.3959), [horseshoe, own])).toBe(own);
  });
});
