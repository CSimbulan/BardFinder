import { describe, expect, it } from "vitest";
import {
  ageText,
  bandListOn,
  bandsSchema,
  cleanAccess,
  dayLabel,
  isOneOff,
  parseLineup,
  priceText,
  rainText,
  seriesLabel,
  showBands,
  showDays,
} from "./one-offs";

describe("one-off shows", () => {
  it("are pop-ups and house shows", () => {
    expect(isOneOff("popup")).toBe(true);
    expect(isOneOff("house_show")).toBe(true);
    expect(isOneOff("bar")).toBe(false);
    expect(isOneOff(null)).toBe(false);
  });

  it("run from the first day to the last, at most 7 days", () => {
    expect(showDays("2026-12-18")).toEqual(["2026-12-18"]);
    expect(showDays("2026-12-18", "2026-12-20")).toEqual([
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(showDays("2026-12-30", "2027-01-02")).toHaveLength(4);
    expect(showDays("2026-12-01", "2026-12-31")).toHaveLength(7);
    expect(showDays("2026-12-18", "2026-12-17")).toEqual(["2026-12-18"]);
  });

  it("read as days of the week", () => {
    expect(dayLabel("2026-12-18")).toBe("Fri Dec 18");
    expect(seriesLabel(showDays("2026-12-18", "2026-12-20"))).toBe("Fri–Sun · 3 days");
    expect(seriesLabel(["2026-12-18"])).toBeNull();
  });

  it("say the price in plain words", () => {
    expect(priceText({ priceMinCents: 0 })).toBe("Free");
    expect(priceText({ pwyc: true, priceMinCents: null })).toBe("Pay what you can");
    expect(priceText({ priceMinCents: 1000, oneOff: true })).toBe("$10 cover");
    expect(priceText({ priceMinCents: 1250 })).toBe("$12.50");
    expect(priceText({ priceMinCents: null })).toBe("");
  });

  it("say the age limit and rain plan", () => {
    expect(ageText("AGE_19")).toBe("19+");
    expect(ageText("ALL_AGES")).toBe("All ages");
    expect(ageText(null)).toBeNull();
    expect(rainText("RAIN_OR_SHINE")).toBe("☀️ Rain or shine");
    expect(rainText(null)).toBeNull();
  });

  it("keep only answered access items", () => {
    expect(cleanAccess({ stepFree: "no", note: "  5 steps down " })).toEqual({
      stepFree: "no",
      note: "5 steps down",
    });
    expect(cleanAccess({})).toBeNull();
    expect(cleanAccess(null)).toBeNull();
  });

  it("read each day's bands", () => {
    const lineup = parseLineup([
      { day: "2026-12-18", bands: "The Rainbirds\nMoss Hollow" },
      { day: "2026-12-19", bands: "" },
    ]);
    expect(lineup).toHaveLength(1);
    expect(bandListOn(lineup, "2026-12-18")).toEqual(["The Rainbirds", "Moss Hollow"]);
    expect(bandListOn(lineup, "2026-12-19")).toEqual([]);
    expect(parseLineup("nonsense")).toEqual([]);
  });

  it("split a typed day into every band, once each", () => {
    const lineup = parseLineup([
      { day: "2026-12-18", bands: "Band 1, Band 2\nBand 3,, band 1 \n  Band   4 " },
    ]);
    expect(bandListOn(lineup, "2026-12-18")).toEqual(["Band 1", "Band 2", "Band 3", "Band 4"]);
  });

  it("clean a saved band list", () => {
    expect(bandsSchema.parse([" Moss Hollow ", "", "moss hollow", "The Rainbirds"])).toEqual([
      "Moss Hollow",
      "The Rainbirds",
    ]);
    expect(bandsSchema.safeParse(["x".repeat(81)]).success).toBe(false);
    expect(bandsSchema.safeParse(Array.from({ length: 21 }, (_, i) => `Band ${i}`)).success).toBe(
      false,
    );
  });

  it("put app lineup bands first, then typed ones not already there", () => {
    expect(showBands(["Moss Hollow"], ["The Rainbirds", "moss hollow", "Static Pines"])).toEqual([
      "Moss Hollow",
      "The Rainbirds",
      "Static Pines",
    ]);
  });
});
