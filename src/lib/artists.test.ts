import { describe, expect, it } from "vitest";
import { ARTIST_GENRE_MAX, artistProfileSchema, isListedGenre } from "./artists";

const profile = (genre: string) => artistProfileSchema.safeParse({ name: "The Lamps", genre });

describe("artist genre", () => {
  it("accepts a listed genre", () => {
    expect(profile("hip_hop").data?.genre).toBe("hip_hop");
    expect(isListedGenre("hip_hop")).toBe(true);
  });

  it("accepts a genre the artist typed in, trimmed", () => {
    expect(profile("  Sea shanties ").data?.genre).toBe("Sea shanties");
    expect(isListedGenre("Sea shanties")).toBe(false);
  });

  it("needs a genre that isn't blank or too long", () => {
    expect(profile("   ").error?.issues[0].message).toBe("Type your genre");
    expect(profile("x".repeat(ARTIST_GENRE_MAX + 1)).success).toBe(false);
  });
});
