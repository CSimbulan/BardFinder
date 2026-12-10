import { describe, expect, it } from "vitest";
import { noticeAge } from "./inbox";

describe("noticeAge", () => {
  const now = new Date("2026-12-10T20:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  it("says how long ago, then the date", () => {
    expect(noticeAge(ago(20_000), now)).toBe("just now");
    expect(noticeAge(ago(5 * 60_000), now)).toBe("5 min ago");
    expect(noticeAge(ago(3 * 3_600_000), now)).toBe("3 h ago");
    expect(noticeAge(ago(26 * 3_600_000), now)).toBe("1 day ago");
    expect(noticeAge(ago(3 * 86_400_000), now)).toBe("3 days ago");
    expect(noticeAge(ago(30 * 86_400_000), now)).toBe("Nov 10");
  });
});
