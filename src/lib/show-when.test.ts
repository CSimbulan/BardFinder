import { describe, expect, it } from "vitest";
import { isThisWeekend, weekendDays } from "./show-when";

describe("this weekend", () => {
  it("is the coming Friday to Sunday, or what's left of it", () => {
    expect(weekendDays("2026-12-16")).toEqual(["2026-12-18", "2026-12-19", "2026-12-20"]); // Wed
    expect(weekendDays("2026-12-18")).toEqual(["2026-12-18", "2026-12-19", "2026-12-20"]); // Fri
    expect(weekendDays("2026-12-19")).toEqual(["2026-12-19", "2026-12-20"]); // Sat
    expect(weekendDays("2026-12-20")).toEqual(["2026-12-20"]); // Sun
  });

  it("counts a Saturday-night show in Toronto time", () => {
    // 9pm Saturday in Toronto is 2am Sunday UTC.
    expect(isThisWeekend("2026-12-20T02:00:00.000Z", "2026-12-16")).toBe(true);
    expect(isThisWeekend("2026-12-22T02:00:00.000Z", "2026-12-16")).toBe(false);
  });
});
