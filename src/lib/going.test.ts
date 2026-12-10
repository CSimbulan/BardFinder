import { describe, expect, it } from "vitest";
import { crowdLabel, friendsGoingText, friendsSummary, shortName } from "./going";

describe("friendsSummary", () => {
  it("is empty with no friends", () => {
    expect(friendsSummary([])).toBe("");
  });

  it("names one friend, shortened past 8 letters", () => {
    expect(friendsSummary(["Ann"])).toBe("Ann");
    expect(friendsSummary(["Christopher"])).toBe("Christo…");
  });

  it("shortens two or three friends", () => {
    expect(shortName("Christopher")).toBe("Chr");
    expect(friendsSummary(["Christopher", "Annabelle"])).toBe("Chr, Ann");
    expect(friendsSummary(["Chris", "Ann", "Bo"])).toBe("Chr, Ann, Bo");
  });

  it("shows two and a count when there are more", () => {
    expect(friendsSummary(["Chris", "Christa", "Christian", "Christine", "Christo"])).toBe(
      "Chr, Chr +3",
    );
  });

  it("says how many friends", () => {
    expect(friendsGoingText(1)).toBe("1 friend going");
    expect(friendsGoingText(5)).toBe("5 friends going");
  });
});

describe("crowdLabel", () => {
  it("hides when no one else is going", () => {
    expect(crowdLabel(0, false)).toBeNull();
    expect(crowdLabel(1, true)).toBeNull();
  });

  it("is exact under 5", () => {
    expect(crowdLabel(1, false)).toEqual({ short: "1 going", full: "1 person is going" });
    expect(crowdLabel(4, true)).toEqual({ short: "4 going", full: "4 people are going" });
  });

  it("rounds down to a general step from 5", () => {
    expect(crowdLabel(5, false)?.short).toBe("5+ going");
    expect(crowdLabel(9, false)?.short).toBe("5+ going");
    expect(crowdLabel(24, false)?.short).toBe("10+ going");
    expect(crowdLabel(137, false)).toEqual({ short: "100+ going", full: "100+ people are going" });
    expect(crowdLabel(4321, false)?.short).toBe("1000+ going");
  });
});
