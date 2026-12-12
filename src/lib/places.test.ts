import { describe, expect, it } from "vitest";
import { distanceText, metresBetween, placeLabel } from "./places";

describe("placeLabel", () => {
  it("reads a street address as number and street", () => {
    expect(
      placeLabel({ housenumber: "22", street: "Dundas Street West", district: "Kensington" }),
    ).toBe("22 Dundas Street West");
  });

  it("leaves out the house number for house shows", () => {
    expect(
      placeLabel(
        {
          housenumber: "22",
          street: "Dundas Street West",
          locality: "Little Italy",
          district: "Davenport",
        },
        true,
      ),
    ).toBe("Dundas Street West, Little Italy");
  });

  it("reads a named place by its name, then its street", () => {
    expect(placeLabel({ name: "Trinity Bellwoods Park", street: "Queen Street West" })).toBe(
      "Trinity Bellwoods Park · Queen Street West",
    );
    expect(placeLabel({ name: "Trinity Bellwoods Park", district: "Trinity–Bellwoods" })).toBe(
      "Trinity Bellwoods Park, Trinity–Bellwoods",
    );
  });

  it("puts a named place before its address, even with a house number", () => {
    expect(
      placeLabel({
        name: "Trinity Bellwoods Park",
        housenumber: "1053",
        street: "Dundas Street West",
        osm_key: "leisure",
        osm_value: "park",
      }),
    ).toBe("Trinity Bellwoods Park · 1053 Dundas Street West");
  });

  it("names an unnamed parking lot by its street", () => {
    expect(placeLabel({ street: "Spadina Avenue", osm_key: "amenity", osm_value: "parking" })).toBe(
      "Parking lot on Spadina Avenue",
    );
  });

  it("falls back to near the street, then the area", () => {
    expect(placeLabel({ street: "Grace Street", district: "Little Italy" })).toBe(
      "Near Grace Street, Little Italy",
    );
    expect(placeLabel({ city: "Toronto" })).toBe("Toronto");
    expect(placeLabel({})).toBe("Toronto");
  });

  it("doesn't repeat a street that is also the name", () => {
    expect(placeLabel({ name: "Queen Street West", street: "Queen Street West" })).toBe(
      "Near Queen Street West",
    );
  });
});

describe("distances", () => {
  it("measures between two points", () => {
    // City Hall to Union Station is about 800 m.
    const m = metresBetween([43.6534, -79.3841], [43.6453, -79.3806]);
    expect(m).toBeGreaterThan(800);
    expect(m).toBeLessThan(1000);
  });

  it("reads as metres or kilometres", () => {
    expect(distanceText(453)).toBe("450 m");
    expect(distanceText(2140)).toBe("2.1 km");
  });
});
