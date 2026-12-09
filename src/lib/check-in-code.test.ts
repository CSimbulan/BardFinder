import { describe, expect, it } from "vitest";
import { checkInCode, parseCheckInCode } from "./check-in-code";

const TOKEN = "0123456789abcdef0123456789abcdef";

describe("check-in codes", () => {
  it("round-trips hand-picked and OpenStreetMap venue ids", () => {
    for (const id of ["v1", "osm-node-10028790595", "osm-way-9"]) {
      expect(parseCheckInCode(checkInCode(id, TOKEN))).toEqual({ venueId: id, token: TOKEN });
    }
  });

  it("rejects the old app's codes, other text and malformed tokens", () => {
    expect(parseCheckInCode("gigfinder:venue:v1")).toBeNull();
    expect(parseCheckInCode("bardfinder:venue:v1")).toBeNull();
    expect(parseCheckInCode("https://example.com")).toBeNull();
    expect(parseCheckInCode("bardfinder:checkin:v1")).toBeNull();
    expect(parseCheckInCode("bardfinder:checkin:v1:not-a-token")).toBeNull();
    expect(parseCheckInCode(`bardfinder:checkin::${TOKEN}`)).toBeNull();
  });
});
