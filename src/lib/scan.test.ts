import { describe, expect, it } from "vitest";
import { checkInCode } from "./check-in-code";
import { looksLikeLink, readScan } from "./scan";

describe("the search scan button", () => {
  it("opens the app's own links", () => {
    expect(readScan("https://bard.website/k7q3", "bard.website")).toEqual({
      kind: "path",
      path: "/k7q3",
    });
    expect(readScan("https://bard.website/event/abc/", "bard.website")).toEqual({
      kind: "path",
      path: "/event/abc",
    });
    expect(readScan("https://example.com/k7q3", "bard.website")).toEqual({ kind: "other" });
  });

  it("knows tickets, check-in codes, and bare codes or names", () => {
    expect(readScan("bft:aaaabbbbcccc", "bard.website").kind).toBe("ticket");
    expect(readScan(checkInCode("v1", "a".repeat(32)), "bard.website").kind).toBe("checkIn");
    expect(readScan("k7q3", "bard.website")).toEqual({ kind: "link", text: "k7q3" });
    expect(readScan("hello world!", "bard.website").kind).toBe("other");
  });

  it("looks up typed text that could be a code or a name", () => {
    expect(looksLikeLink("k7q3")).toBe(true);
    expect(looksLikeLink("@therainbirds")).toBe(true);
    expect(looksLikeLink("map")).toBe(false);
    expect(looksLikeLink("jazz tonight?")).toBe(false);
  });
});
