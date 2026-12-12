import { describe, expect, it } from "vitest";
import { statSheet } from "./stat-sheet";

const at = (iso: string) => new Date(iso);

describe("statSheet", () => {
  it("counts gigs, venues, genres, hours and gigs per month", () => {
    const s = statSheet(
      [
        {
          day: "2026-11-02",
          venueId: "a",
          genres: ["rock", "punk"],
          startsAt: at("2026-11-02T01:00:00Z"),
          endsAt: at("2026-11-02T03:00:00Z"),
        },
        { day: "2026-12-01", venueId: "a", genres: ["rock"], startsAt: null, endsAt: null },
        { day: "2026-12-05", venueId: "b", genres: [], startsAt: null, endsAt: null },
      ],
      "2026-12-11",
      3,
    );
    expect(s.since).toBe("2026-11-02");
    expect(s.gigs).toBe(3);
    expect(s.venues).toBe(2);
    expect(s.genres).toEqual([
      { genre: "rock", count: 2 },
      { genre: "punk", count: 1 },
    ]);
    expect(s.hours).toBe(8);
    expect(s.months).toEqual([
      { month: "OCT", count: 0 },
      { month: "NOV", count: 1 },
      { month: "DEC", count: 2 },
    ]);
  });

  it("is empty with no check-ins", () => {
    const s = statSheet([], "2026-01-15", 2);
    expect(s).toMatchObject({ since: null, gigs: 0, venues: 0, hours: 0, genres: [] });
    expect(s.months.map((m) => m.month)).toEqual(["DEC", "JAN"]);
  });
});
