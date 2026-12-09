import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  fetchTicketmasterEvents,
  genresFor,
  mapTicketmasterEvent,
  searchUrl,
  TicketmasterError,
  type ImportedEvent,
  type SavedTicketmaster,
  type TmEvent,
} from "./ticketmaster";

const sample = JSON.parse(
  readFileSync("prisma/seed/ticketmaster-sample.json", "utf8"),
) as SavedTicketmaster;
const byId = (id: string) => sample.events.find((e) => e.id === id)!;
const mapped = (id: string): ImportedEvent => {
  const result = mapTicketmasterEvent(byId(id));
  if (!("event" in result)) throw new Error(`${id} was skipped: ${result.skipped}`);
  return result.event;
};

describe("mapping Ticketmaster events", () => {
  it("takes the title, headliner, time, venue, prices, link and a wide picture", () => {
    const e = mapped("vvG1sample01");
    expect(e).toMatchObject({
      externalId: "vvG1sample01",
      title: "Northern Static",
      artistName: "Northern Static",
      genres: ["alternative", "rock"],
      priceMinCents: 2500,
      priceMaxCents: 3500,
      ticketUrl: "https://www.ticketmaster.ca/event/vvG1sample01",
      status: "ACTIVE",
      venue: {
        externalId: "KovZpZAtest01",
        name: "Horseshoe Tavern",
        latitude: 43.649055,
        longitude: -79.395966,
        address: "370 Queen St. W",
      },
    });
    expect(e.startsAt.toISOString()).toBe("2026-12-10T02:00:00.000Z");
    // 16:9 and at most 1,200 px wide.
    expect(e.imageUrl).toMatch(/RETINA_LANDSCAPE_16_9/);
  });

  it("uses the Toronto date and time when there's no exact time", () => {
    expect(mapped("vvG1sample02").startsAt.toISOString()).toBe("2026-12-11T01:00:00.000Z");
    expect(mapped("vvG1sample02").artistName).toBe("Velvet Coast");
  });

  it("keeps only Canadian prices", () => {
    expect(mapped("vvG1sample03")).toMatchObject({ priceMinCents: 8950, priceMaxCents: 24900 });
    expect(mapped("vvG1sample06")).toMatchObject({ priceMinCents: null, priceMaxCents: null });
    // $0 to $45 isn't free.
    expect(mapped("vvG1sample10")).toMatchObject({ priceMinCents: null, priceMaxCents: 4500 });
  });

  it("marks cancelled and postponed shows cancelled; rescheduled ones stay on", () => {
    expect(mapped("vvG1sample04").status).toBe("CANCELLED");
    expect(mapped("vvG1sample08").status).toBe("CANCELLED");
    expect(mapped("vvG1sample09").status).toBe("ACTIVE");
  });

  it("leaves out shows without a time or a venue location", () => {
    expect(mapTicketmasterEvent(byId("vvG1sample05"))).toEqual({ skipped: "no date or time yet" });
    expect(mapTicketmasterEvent(byId("vvG1sample07"))).toEqual({
      skipped: "venue has no location",
    });
  });

  it("maps genre names onto BardFinder's genres", () => {
    const g = (genre: string, subGenre: string) =>
      genresFor({
        id: "x",
        name: "x",
        classifications: [{ genre: { name: genre }, subGenre: { name: subGenre } }],
      });
    expect(g("Hip-Hop/Rap", "Hip-Hop/Rap")).toEqual(["hip_hop"]);
    expect(g("Dance/Electronic", "House")).toEqual(["electronic"]);
    expect(g("R&B", "Soul")).toEqual(["r&b"]);
    expect(g("Classical", "Orchestral")).toEqual(["classical"]);
    expect(g("Other", "Undefined")).toEqual([]);
  });

  it("shortens long names to the form's limits", () => {
    const long: TmEvent = { ...byId("vvG1sample01"), name: "A".repeat(200) };
    delete long._embedded!.attractions;
    const result = mapTicketmasterEvent(long);
    expect("event" in result && result.event.title.length).toBe(80);
    expect("event" in result && result.event.artistName.length).toBe(60);
  });
});

describe("fetching from Ticketmaster", () => {
  const from = new Date("2026-12-09T05:00:00Z");
  /** A fake API: `perWindow(start)` says how many events a search has. */
  function fakeApi(perWindow: (start: Date, end: Date) => number) {
    const calls: URL[] = [];
    const fetchImpl = (async (input: string) => {
      const url = new URL(input);
      calls.push(url);
      const start = new Date(url.searchParams.get("startDateTime")!);
      const end = new Date(url.searchParams.get("endDateTime")!);
      const total = perWindow(start, end);
      const size = Number(url.searchParams.get("size"));
      const page = Number(url.searchParams.get("page"));
      const count = Math.max(0, Math.min(size, total - page * size));
      const events = Array.from({ length: count }, (_, i) => ({
        id: `${start.toISOString()}-${page * size + i}`,
        name: "Show",
      }));
      return new Response(
        JSON.stringify({
          _embedded: count ? { events } : undefined,
          page: { totalElements: total, totalPages: Math.ceil(total / size), number: page },
        }),
      );
    }) as unknown as typeof fetch;
    return { calls, fetchImpl };
  }

  it("searches Toronto music a week at a time, through every page", async () => {
    const api = fakeApi(() => 250);
    const events = await fetchTicketmasterEvents({
      apiKey: "key",
      from,
      days: 14,
      fetchImpl: api.fetchImpl,
      pauseMs: 0,
    });
    expect(events).toHaveLength(500);
    expect(api.calls).toHaveLength(4); // 2 weeks × 2 pages
    const q = api.calls[0]!.searchParams;
    expect(q.get("city")).toBe("Toronto");
    expect(q.get("countryCode")).toBe("CA");
    expect(q.get("classificationName")).toBe("music");
    expect(q.get("startDateTime")).toBe("2026-12-09T05:00:00Z");
    expect(q.get("endDateTime")).toBe("2026-12-16T05:00:00Z");
  });

  it("splits a week with more results than Ticketmaster will page through", async () => {
    // A whole week has 1,500 events; half a week has 750.
    const api = fakeApi((start, end) =>
      (end.getTime() - start.getTime()) / 86_400_000 > 4 ? 1500 : 750,
    );
    const events = await fetchTicketmasterEvents({
      apiKey: "key",
      from,
      days: 7,
      fetchImpl: api.fetchImpl,
      pauseMs: 0,
    });
    expect(events).toHaveLength(1500);
  });

  it("says when the key is refused", async () => {
    const fetchImpl = (async () => new Response("", { status: 401 })) as unknown as typeof fetch;
    await expect(
      fetchTicketmasterEvents({ apiKey: "bad", from, days: 7, fetchImpl, pauseMs: 0 }),
    ).rejects.toThrow(TicketmasterError);
  });

  it("asks in whole seconds", () => {
    const url = new URL(searchUrl("k", new Date("2026-12-09T05:00:00.123Z"), from, 0));
    expect(url.searchParams.get("startDateTime")).toBe("2026-12-09T05:00:00Z");
  });
});
