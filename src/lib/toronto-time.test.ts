import { describe, expect, it } from "vitest";
import { addDays, dayAsDate, torontoDay, torontoTime } from "./toronto-time";

describe("torontoDay", () => {
  it("uses Toronto's date, not UTC's", () => {
    // 02:30 UTC on Jan 10 is still the evening of Jan 9 in Toronto (UTC−5).
    expect(torontoDay(new Date("2026-01-10T02:30:00Z"))).toBe("2026-01-09");
    expect(torontoDay(new Date("2026-01-10T05:30:00Z"))).toBe("2026-01-10");
    // Summer (UTC−4).
    expect(torontoDay(new Date("2026-07-01T03:59:00Z"))).toBe("2026-06-30");
    expect(torontoDay(new Date("2026-07-01T04:00:00Z"))).toBe("2026-07-01");
  });
});

describe("torontoTime", () => {
  it("turns a Toronto wall time into the right moment in winter and summer", () => {
    expect(torontoTime("2026-01-09", "21:00").toISOString()).toBe("2026-01-10T02:00:00.000Z");
    expect(torontoTime("2026-07-01", "21:00").toISOString()).toBe("2026-07-02T01:00:00.000Z");
  });

  it("handles the days the clocks change", () => {
    // Clocks go forward at 02:00 on 2026-03-08 and back at 02:00 on 2026-11-01.
    expect(torontoTime("2026-03-08", "01:30").toISOString()).toBe("2026-03-08T06:30:00.000Z");
    expect(torontoTime("2026-03-08", "20:00").toISOString()).toBe("2026-03-09T00:00:00.000Z");
    expect(torontoTime("2026-11-01", "20:00").toISOString()).toBe("2026-11-02T01:00:00.000Z");
  });

  it("round-trips with torontoDay", () => {
    for (const day of ["2026-01-31", "2026-03-08", "2026-11-01", "2026-12-31"]) {
      expect(torontoDay(torontoTime(day, "23:59"))).toBe(day);
      expect(torontoDay(torontoTime(day, "00:00"))).toBe(day);
    }
  });
});

describe("addDays", () => {
  it("crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

it("dayAsDate is UTC midnight", () => {
  expect(dayAsDate("2026-12-09").toISOString()).toBe("2026-12-09T00:00:00.000Z");
});
