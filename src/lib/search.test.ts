import { describe, expect, it } from "vitest";
import { rankSuggestedShows } from "./search";

describe("rankSuggestedShows", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 10, h));
  it("puts favourite genres first, then the biggest crowd, then the soonest", () => {
    const shows = [
      { id: "a", genres: ["jazz"], going: 50, startsAt: at(1) },
      { id: "b", genres: ["punk"], going: 2, startsAt: at(3) },
      { id: "c", genres: ["rock", "punk"], going: 9, startsAt: at(5) },
      { id: "d", genres: ["jazz"], going: 50, startsAt: at(0) },
    ];
    expect(rankSuggestedShows(shows, ["punk"]).map((s) => s.id)).toEqual(["c", "b", "d", "a"]);
    expect(rankSuggestedShows(shows, []).map((s) => s.id)).toEqual(["d", "a", "c", "b"]);
  });
});
