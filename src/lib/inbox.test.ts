import { describe, expect, it } from "vitest";
import { noticeAge, shouldPopUp } from "./inbox";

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

describe("shouldPopUp", () => {
  const now = new Date("2026-12-10T20:00:00Z");
  const notice = (minutesAgo: number) => ({
    id: "n1",
    createdAt: new Date(now.getTime() - minutesAgo * 60_000),
  });
  it("pops up a new, recent notice once, and not on the Inbox", () => {
    expect(shouldPopUp(notice(1), null, "/events", now)).toBe(true);
    expect(shouldPopUp(notice(1), "n0", "/events", now)).toBe(true);
    expect(shouldPopUp(notice(1), "n1", "/events", now)).toBe(false);
    expect(shouldPopUp(notice(1), null, "/inbox", now)).toBe(false);
    expect(shouldPopUp(notice(30), null, "/events", now)).toBe(false);
    expect(shouldPopUp(null, null, "/events", now)).toBe(false);
  });
});
