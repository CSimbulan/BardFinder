import { describe, expect, it } from "vitest";
import {
  characterSchema,
  DEFAULT_CHARACTER,
  favoriteGenresSchema,
  playerNameSchema,
  outfitColor,
  SKIN_TONES,
} from "./character";
import { itemIconSvg } from "./item-icons";
import { containsBadWord } from "./name-filter";
import { ACHIEVEMENTS, earnedAchievements, levelFor } from "./progress";
import { parseEquipped, SLOTS, STORE_ITEMS, storeItem } from "./store-catalog";

describe("the name filter", () => {
  it("blocks listed words as whole words, plurals and spelled-out letters", () => {
    for (const text of [
      "shit",
      "Big Ass",
      "bitches",
      "f u c k",
      "F.U.C.K.",
      "fuck69",
      "Motherfucker",
    ]) {
      expect(containsBadWord(text), text).toBe(true);
    }
  });

  it("lets through words that only contain them", () => {
    for (const text of [
      "Classical",
      "Bass Face",
      "Dickens",
      "Spicy Jazz",
      "Scunthorpe",
      "Hancock",
      "Cocktail Hour",
      "Japan",
      "Assembly",
      "Glass Animals",
      "a b c",
    ]) {
      expect(containsBadWord(text), text).toBe(false);
    }
  });
});

describe("the character rules", () => {
  it("accept the default look and trim names", () => {
    expect(characterSchema.parse(DEFAULT_CHARACTER)).toEqual(DEFAULT_CHARACTER);
    expect(playerNameSchema.parse("  JazzHunter  ")).toBe("JazzHunter");
  });

  it("start bards bare: the base outfit is their skin tone until they pick a colour", () => {
    expect(DEFAULT_CHARACTER.outfit).toBe("skin");
    expect(outfitColor(DEFAULT_CHARACTER)).toBe(SKIN_TONES[0]);
    expect(outfitColor({ skin: SKIN_TONES[3], outfit: "skin" })).toBe(SKIN_TONES[3]);
    expect(outfitColor({ skin: SKIN_TONES[3], outfit: "#e94560" })).toBe("#e94560");
    expect(outfitColor(null)).toBe(SKIN_TONES[0]);
  });

  it("keep favourite genres from the list, once each", () => {
    expect(favoriteGenresSchema.parse(["jazz", "lo_fi", "jazz"])).toEqual(["jazz", "lo_fi"]);
    expect(favoriteGenresSchema.safeParse(["jazz", "nope"]).success).toBe(false);
  });
});

describe("the store catalogue", () => {
  it("has 36 items with unique ids, valid slots and prices, each with its own icon", () => {
    expect(STORE_ITEMS).toHaveLength(36);
    expect(new Set(STORE_ITEMS.map((i) => i.id)).size).toBe(36);
    for (const item of STORE_ITEMS) {
      expect(SLOTS).toContain(item.slot);
      expect(item.currency === "free" ? item.price === 0 : item.price > 0).toBe(true);
      expect(itemIconSvg(item.id, "#123456")).not.toContain('<circle cx="16" cy="16" r="12"');
    }
    // One free starter item in each clothing slot.
    expect(STORE_ITEMS.filter((i) => i.currency === "free").map((i) => i.slot)).toEqual([
      "hat",
      "shirt",
      "pants",
      "shoes",
    ]);
  });

  it("reads stored equipment, dropping unknown items and items in the wrong slot", () => {
    expect(
      parseEquipped({ hat: "hat_crown", shoes: "hat_beanie", shirt: "nope", accessory: 7 }),
    ).toEqual({ hat: "hat_crown" });
    expect(parseEquipped(null)).toEqual({});
    expect(storeItem("acc_cape")?.currency).toBe("coins");
  });
});

describe("levels and trophies", () => {
  it("go up every 5 check-ins, with trophies at 1, 3, 5, 10, 25 and 50", () => {
    expect([0, 4, 5, 9, 10, 52].map(levelFor)).toEqual([1, 1, 2, 2, 3, 11]);
    expect(ACHIEVEMENTS.map((a) => a.req)).toEqual([1, 3, 5, 10, 25, 50]);
    expect(earnedAchievements(4).map((a) => a.type)).toEqual(["first_show", "encore"]);
  });
});
