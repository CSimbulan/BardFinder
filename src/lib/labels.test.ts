import { describe, expect, it } from "vitest";
import { fitLabel } from "./labels";

const length = (s: string) => Array.from(s).length;

describe("short labels", () => {
  it("show a name that fits in full", () => {
    expect(fitLabel("THE GARRISON", 14)).toBe("THE GARRISON");
    expect(fitLabel("HORSESHOE TAVERN", 16)).toBe("HORSESHOE TAVERN");
    expect(fitLabel("", 14)).toBe("");
  });

  it("cut a long name at a word break and end it in an ellipsis", () => {
    expect(fitLabel("THE CAMERON HOUSE", 14)).toBe("THE CAMERON…");
    expect(fitLabel("BOVINE SEX CLUB", 14)).toBe("BOVINE SEX…");
    // The break falls right where the room runs out.
    expect(fitLabel("BAD DOG THEATRE CO.", 16)).toBe("BAD DOG THEATRE…");
  });

  it("drop joining words and punctuation left hanging at the cut", () => {
    expect(fitLabel("BREAKWALL BBQ & SMOKEHOUSE", 16)).toBe("BREAKWALL BBQ…");
    expect(fitLabel("TENJIM YOKOCHO: KARAOKE & BAR", 16)).toBe("TENJIM YOKOCHO…");
    expect(fitLabel("CC’S BAR, GRILL AND PATIO", 10)).toBe("CC’S BAR…");
  });

  it("can cut after a dash or slash", () => {
    expect(fitLabel("SAINT-JEAN-BAPTISTE HALL", 14)).toBe("SAINT-JEAN…");
    expect(fitLabel("BAR/KITCHEN/STAGE", 14)).toBe("BAR/KITCHEN…");
  });

  it("cut a single long word mid-word, with an ellipsis", () => {
    expect(fitLabel("SUPERCALIFRAGILISTIC", 14)).toBe("SUPERCALIFRAG…");
    // A break too near the start would leave almost nothing, so the cut goes mid-word.
    expect(fitLabel("A VERYLONGVENUENAME", 14)).toBe("A VERYLONGVEN…");
  });

  it("never go over the room given", () => {
    const names = [
      "THE CAMERON HOUSE",
      "Three Monks and a Duck",
      "Theatre for Young Audiences",
      "SUPERCALIFRAGILISTICEXPIALIDOCIOUS",
    ];
    for (const max of [2, 8, 10, 12, 14, 16]) {
      for (const name of names) expect(length(fitLabel(name, max))).toBeLessThanOrEqual(max);
    }
  });

  it("count emoji and accented letters as one character and never split them", () => {
    expect(fitLabel("🎸🎸🎸🎸🎸🎸", 6)).toBe("🎸🎸🎸🎸🎸🎸");
    expect(fitLabel("🎸🎸🎸🎸🎸🎸🎸", 6)).toBe("🎸🎸🎸🎸🎸…");
    expect(fitLabel("CAFÉ DÉPANNEUR", 14)).toBe("CAFÉ DÉPANNEUR");
    // "É" written as E plus a combining accent is joined into one letter first.
    expect(fitLabel("CAFÉ DÉPANNEUR", 14)).toBe("CAFÉ DÉPANNEUR");
    // "CAFÉ…" would lose too much, so the cut goes mid-word.
    expect(fitLabel("CAFÉ DÉPANNEUR À MONTRÉAL", 14)).toBe("CAFÉ DÉPANNEU…");
  });

  it("tidy up stray spaces", () => {
    expect(fitLabel("  The   Rex  ", 14)).toBe("The Rex");
  });
});
