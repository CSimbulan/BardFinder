import { describe, expect, it } from "vitest";
import { ARTIST_GENRES } from "./artists";
import { BUSKER_GENRES } from "./buskers";
import { FAVORITE_GENRES, favoriteGenresSchema } from "./character";
import { EVENT_GENRES, eventInputError, genreColor, type EventInput } from "./events";
import { GENRE_IDS, GENRES, genreId, genreInfo, genreLabel } from "./genres";

// The genres shows used to have, before shows took the favourites list. Old shows, bands and
// venues are stored with these ids.
const OLD_SHOW_GENRES = [
  "rock",
  "pop",
  "jazz",
  "blues",
  "country",
  "electronic",
  "hip_hop",
  "reggae",
  "folk",
  "classical",
  "indie",
  "punk",
  "metal",
  "r&b",
  "alternative",
];

describe("the genre list", () => {
  it("is the one list favourites, shows, bands and buskers pick from", () => {
    expect(FAVORITE_GENRES).toEqual(GENRE_IDS);
    expect(EVENT_GENRES).toEqual(GENRE_IDS);
    expect(ARTIST_GENRES).toEqual(GENRE_IDS);
    expect(BUSKER_GENRES).toEqual([...GENRE_IDS, "other"]);
  });

  it("has unique lowercase ids, each with a capitalised label", () => {
    expect(new Set(GENRE_IDS).size).toBe(GENRE_IDS.length);
    for (const g of GENRES) {
      expect(g.id).toBe(g.id.toLowerCase());
      expect(g.label[0]).toBe(g.label[0].toUpperCase());
    }
  });

  it("still has every genre old shows were saved with, first and in order", () => {
    expect(GENRE_IDS.slice(0, OLD_SHOW_GENRES.length)).toEqual(OLD_SHOW_GENRES);
  });
});

describe("genreLabel", () => {
  it("shows stored ids capitalised", () => {
    expect(genreLabel("rock")).toBe("Rock");
    expect(genreLabel("hip_hop")).toBe("Hip Hop");
    expect(genreLabel("r&b")).toBe("R&B");
    expect(genreLabel("lo_fi")).toBe("Lo-Fi");
  });

  it("shows a genre in any casing the same way", () => {
    expect(genreLabel("ROCK")).toBe("Rock");
    expect(genreLabel("Hip Hop")).toBe("Hip Hop");
    expect(genreLabel("R&B")).toBe("R&B");
  });

  it("shows a typed-in genre as typed", () => {
    expect(genreLabel("Sea shanties")).toBe("Sea shanties");
    expect(genreLabel("sea_shanties")).toBe("sea shanties");
  });
});

describe("genreId and genreInfo", () => {
  it("find the listed genre whatever the casing", () => {
    expect(genreId("hip_hop")).toBe("hip_hop");
    expect(genreId("Hip Hop")).toBe("hip_hop");
    expect(genreId("Math-Rock")).toBe("math_rock");
    expect(genreInfo("FOLK")?.emoji).toBe("🪕");
  });

  it("know nothing of a genre that isn't listed", () => {
    expect(genreId("sea shanties")).toBeNull();
    expect(genreInfo("")).toBeUndefined();
  });

  it("give old capitalised values their colour", () => {
    expect(genreColor("Jazz")).toBe(genreColor("jazz"));
    expect(genreColor("nope")).toBe("#9cc6e6");
  });
});

describe("picking genres", () => {
  it("lets a show have a genre that's only on the favourites list", () => {
    const form: EventInput = {
      venueId: "v1",
      title: "Night",
      date: "2026-12-09",
      startTime: "21:00",
      endTime: "23:30",
      genre: "shoegaze",
      admission: "FREE",
      price: 0,
    };
    expect(eventInputError(form, "2026-12-09")).toBeNull();
    expect(eventInputError({ ...form, genre: "polka" }, "2026-12-09")).toBe(
      "Pick a genre from the list",
    );
  });

  it("lets a player pick any listed genre as a favourite", () => {
    expect(favoriteGenresSchema.safeParse(["prog_metal", "rock"]).success).toBe(true);
    expect(favoriteGenresSchema.safeParse(["Rock"]).success).toBe(false);
  });
});
