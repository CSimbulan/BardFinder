import { describe, expect, it } from "vitest";
import {
  buildAddress,
  buildOverpassQuery,
  matchCurated,
  nameSimilarity,
  namesMatch,
  normalizeElement,
  normalizeInstagram,
  normalizeOverpass,
  planSync,
  summarize,
  venueTypeFor,
  type ExistingVenue,
  type OsmElement,
  type OsmVenue,
} from "./osm";

const node = (
  id: number,
  tags: Record<string, string>,
  lat = 43.649,
  lon = -79.396,
): OsmElement => ({
  type: "node",
  id,
  lat,
  lon,
  tags,
});
const venue = (el: OsmElement) => normalizeElement(el)!;

/** A venue row as the database would have it. */
function row(fields: Partial<ExistingVenue> & { id: string; name: string }): ExistingVenue {
  return {
    latitude: 43.649,
    longitude: -79.396,
    address: null,
    venueType: "bar",
    osmAmenity: null,
    liveMusic: null,
    openingHours: null,
    phone: null,
    website: null,
    instagram: null,
    osmType: null,
    osmId: null,
    source: "OSM",
    active: true,
    missingSince: null,
    ...fields,
  };
}
/** What a venue row looks like after a sync created it from `v`. */
const created = (v: OsmVenue): ExistingVenue => row({ ...v, source: "OSM" });

describe("buildOverpassQuery", () => {
  it("targets the City of Toronto and asks for centres of buildings", () => {
    const q = buildOverpassQuery();
    expect(q).toContain('"wikidata"="Q172"');
    expect(q).toContain("nightclub");
    expect(q).toContain("live_music");
    expect(q).toContain('"theatre:genre"!~"comedy"');
    expect(q).toContain("out center tags");
  });
});

describe("venueTypeFor", () => {
  it.each([
    [{ amenity: "bar" }, "bar"],
    [{ amenity: "biergarten" }, "bar"],
    [{ amenity: "pub" }, "pub"],
    [{ amenity: "nightclub" }, "club"],
    [{ amenity: "music_venue" }, "music_venue"],
    [{ amenity: "concert_hall" }, "concert_hall"],
    [{ amenity: "theatre" }, "theater"],
    [{ amenity: "theatre", "theatre:genre": "philharmonic" }, "concert_hall"],
    [{ amenity: "theatre", "theatre:type": "concert_hall" }, "concert_hall"],
    [{ amenity: "theatre", "theatre:type": "amphi" }, "outdoor_space"],
    [{ amenity: "restaurant", live_music: "yes" }, "restaurant"],
    [{ amenity: "cafe", live_music: "yes" }, "cafe"],
    [{ leisure: "park", live_music: "yes" }, "outdoor_space"],
    [{ amenity: "community_centre", live_music: "yes" }, "other"],
  ])("%o -> %s", (tags, type) => {
    expect(venueTypeFor(tags as Record<string, string>)).toBe(type);
  });
});

describe("normalizeElement", () => {
  it("maps OSM tags to venue fields", () => {
    const v = normalizeElement(
      node(123, {
        amenity: "bar",
        name: " The Horseshoe Tavern ",
        "addr:housenumber": "370",
        "addr:street": "Queen Street West",
        opening_hours: "Mo-Su 12:00-02:00",
        phone: "+1 416 598 4226",
        website: "horseshoetavern.com",
        "contact:instagram": "https://www.instagram.com/horseshoetavern/",
        live_music: "yes",
      }),
    );
    expect(v).toEqual({
      id: "osm-node-123",
      name: "The Horseshoe Tavern",
      latitude: 43.649,
      longitude: -79.396,
      address: "370 Queen Street West",
      venueType: "bar",
      osmAmenity: "bar",
      liveMusic: true,
      openingHours: "Mo-Su 12:00-02:00",
      phone: "+1 416 598 4226",
      website: "https://horseshoetavern.com",
      instagram: "@horseshoetavern",
      osmType: "node",
      osmId: 123,
    });
  });

  it("uses the centre of ways and relations", () => {
    const v = normalizeElement({
      type: "way",
      id: 9,
      center: { lat: 43.1, lon: -79.2 },
      tags: { amenity: "pub", name: "P" },
    });
    expect(v).toMatchObject({
      id: "osm-way-9",
      latitude: 43.1,
      longitude: -79.2,
      venueType: "pub",
    });
  });

  it("skips unnamed places, excluded amenities and places without a location", () => {
    expect(normalizeElement(node(1, { amenity: "bar" }))).toBeNull();
    expect(
      normalizeElement(node(2, { amenity: "stripclub", name: "X", live_music: "yes" })),
    ).toBeNull();
    expect(
      normalizeElement({ type: "way", id: 3, tags: { amenity: "bar", name: "No centre" } }),
    ).toBeNull();
    expect(
      normalizeElement(node(5, { amenity: "theatre", name: "Comedy Club Danforth" })),
    ).toBeNull();
    expect(normalizeElement(node(6, { amenity: "theatre", name: "TIFF Lightbox" }))).toBeNull();
    // Only theatres are filtered by name.
    expect(normalizeElement(node(7, { amenity: "bar", name: "Comedy Bar" }))).not.toBeNull();
  });

  it("leaves missing details null", () => {
    expect(normalizeElement(node(4, { amenity: "pub", name: "Bare Pub" }))).toMatchObject({
      address: null,
      phone: null,
      website: null,
      instagram: null,
      openingHours: null,
      liveMusic: null,
    });
  });
});

describe("small helpers", () => {
  it("builds addresses with units and falls back to addr:full", () => {
    expect(
      buildAddress({ "addr:housenumber": "12", "addr:street": "Clinton St", "addr:unit": "2" }),
    ).toBe("12 Clinton St, Unit 2");
    expect(buildAddress({ "addr:full": "1 Front St E" })).toBe("1 Front St E");
    expect(buildAddress({})).toBeNull();
  });

  it("normalizes instagram handles", () => {
    expect(normalizeInstagram("@sneakydees")).toBe("@sneakydees");
    expect(normalizeInstagram("instagram.com/elmocambo")).toBe("@elmocambo");
    expect(normalizeInstagram("not a handle!")).toBeNull();
  });

  it("matches names loosely", () => {
    expect(namesMatch("Lee's Palace", "Lees Palace")).toBe(true);
    expect(namesMatch("Café Pamenar", "Cafe Pamenar")).toBe(true);
    expect(namesMatch("The Rex Hotel Jazz Bar", "The Rex Hotel Jazz & Blues Bar")).toBe(false);
    expect(namesMatch("Rex Hotel", "The Rex Hotel Jazz Bar")).toBe(true);
    // Too short to match inside a longer name.
    expect(namesMatch("Bar", "Bar Raval")).toBe(false);
  });
});

describe("normalizeOverpass", () => {
  it("drops a duplicate of the same bar mapped as a node and a building", () => {
    const venues = normalizeOverpass({
      elements: [
        node(
          1,
          { amenity: "bar", name: "Rivoli", opening_hours: "Mo-Su 11:30-02:00" },
          43.64927,
          -79.39489,
        ),
        {
          type: "way",
          id: 2,
          center: { lat: 43.6493, lon: -79.395 },
          tags: { amenity: "bar", name: "Rivoli" },
        },
        node(3, { amenity: "bar", name: "Cameron House" }, 43.64864, -79.39757),
      ],
    });
    expect(venues.map((v) => v.id)).toEqual(["osm-node-1", "osm-node-3"]);
  });

  it("drops a near-identical name at the same spot but keeps different bars next door", () => {
    const venues = normalizeOverpass({
      elements: [
        node(
          1,
          { amenity: "bar", name: "Rock 'N' Horse Saloon", "addr:street": "Adelaide Street West" },
          43.6478,
          -79.3912,
        ),
        node(2, { amenity: "bar", name: "Rock N' Horse" }, 43.64782, -79.39122),
        node(3, { amenity: "bar", name: "The Horseshoe Tavern" }, 43.64785, -79.3912),
      ],
    });
    expect(venues.map((v) => v.name)).toEqual(["Rock 'N' Horse Saloon", "The Horseshoe Tavern"]);
  });
});

const horseshoeSeed = row({
  id: "v1",
  name: "The Horseshoe Tavern",
  latitude: 43.6490702,
  longitude: -79.3958951,
  phone: "(416) 598-4226",
  source: "SEED",
});

describe("matchCurated", () => {
  const osm = venue(node(10, { amenity: "bar", name: "Horseshoe Tavern" }, 43.6491, -79.396));

  it("matches the same name close by", () => {
    expect(matchCurated(osm, [horseshoeSeed])?.id).toBe("v1");
  });

  it("does not match when too far away", () => {
    expect(matchCurated({ ...osm, latitude: 43.66 }, [horseshoeSeed])).toBeNull();
  });

  it("matches a reworded name only when very close", () => {
    const rex = {
      id: "v9",
      name: "The Rex Hotel Jazz Bar",
      latitude: 43.6505964,
      longitude: -79.3885233,
    };
    const osmRex = { name: "The Rex Jazz & Blues Bar", latitude: 43.6506, longitude: -79.3886 };
    expect(nameSimilarity(osmRex.name, rex.name)).toBe(0.5);
    expect(matchCurated(osmRex, [rex])?.id).toBe("v9");
    expect(matchCurated({ ...osmRex, latitude: 43.6515 }, [rex])).toBeNull(); // ~100 m away
  });

  it("does not match a different name next door", () => {
    expect(matchCurated({ ...osm, name: "Cameron House" }, [horseshoeSeed])).toBeNull();
  });
});

describe("planSync", () => {
  const horseshoe = venue(
    node(
      10,
      { amenity: "bar", name: "Horseshoe Tavern", opening_hours: "Mo-Su 12:00-02:00" },
      43.6491,
      -79.396,
    ),
  );
  const newPub = venue(node(20, { amenity: "pub", name: "New Pub" }, 43.7, -79.4));

  it("merges OSM into the matching hand-picked venue and adds new venues", () => {
    const plan = planSync([horseshoe, newPub], [horseshoeSeed]);
    expect(plan.creates.map((v) => v.id)).toEqual(["osm-node-20"]);
    expect(plan.matchedCurated).toEqual([
      { id: "v1", name: "The Horseshoe Tavern", osmName: "Horseshoe Tavern" },
    ]);
    expect(plan.unmatchedCurated).toEqual([]);
    expect(plan.updates).toEqual([
      {
        id: "v1",
        data: {
          latitude: 43.6491,
          longitude: -79.396,
          osmAmenity: "bar",
          openingHours: "Mo-Su 12:00-02:00",
          osmType: "node",
          osmId: 10,
        },
      },
    ]);
  });

  it("keeps a hand-picked venue's own name and the details OSM lacks", () => {
    const [update] = planSync([horseshoe], [horseshoeSeed]).updates;
    expect(update!.data).not.toHaveProperty("name"); // stays "The Horseshoe Tavern"
    expect(update!.data).not.toHaveProperty("phone"); // OSM has none: keeps (416) 598-4226
  });

  it("writes nothing when nothing changed, and finds the same venues next time", () => {
    const first = planSync([horseshoe, newPub], [horseshoeSeed]);
    const afterFirst = [
      { ...horseshoeSeed, ...first.updates[0]!.data },
      ...first.creates.map(created),
    ];
    const second = planSync([horseshoe, newPub], afterFirst);
    expect(second.creates).toEqual([]);
    expect(second.updates).toEqual([]);
    expect(second.seen).toEqual(["v1", "osm-node-20"]);
  });

  it("updates only the fields OSM changed", () => {
    const renamed = { ...newPub, name: "Newer Pub", phone: "416-555-0100" };
    const plan = planSync([renamed], [created(newPub)]);
    expect(plan.updates).toEqual([
      { id: "osm-node-20", data: { name: "Newer Pub", phone: "416-555-0100" } },
    ]);
  });

  it("brings back a venue that returned to OSM", () => {
    const gone = { ...created(newPub), active: false, missingSince: new Date("2026-11-01") };
    expect(planSync([newPub], [gone]).updates).toEqual([
      { id: "osm-node-20", data: { active: true, missingSince: null } },
    ]);
  });

  it("hides venues that left OSM, but never hand-picked or user-added ones", () => {
    const existing = [
      row({ id: "osm-node-99", name: "Closed Bar", osmType: "node", osmId: 99 }),
      row({ id: "v1", name: "The Horseshoe Tavern", osmType: "node", osmId: 10, source: "SEED" }),
      row({ id: "v2", name: "Massey Hall", latitude: 43.654, longitude: -79.379, source: "SEED" }),
      row({ id: "u1", name: "My House Show", source: "USER" }),
    ];
    const plan = planSync([newPub], existing);
    expect(plan.deactivate).toEqual(["osm-node-99"]);
    expect(plan.unmatchedCurated).toEqual([{ id: "v2", name: "Massey Hall" }]);
  });
});

describe("summarize", () => {
  it("counts types and hours", () => {
    const s = summarize([
      { venueType: "bar", openingHours: "x" },
      { venueType: "bar", openingHours: null },
      { venueType: "club", openingHours: "y" },
    ]);
    expect(s).toEqual({ total: 3, withHours: 2, byType: { bar: 2, club: 1 } });
  });
});
