import { describe, expect, it } from "vitest";
import { closedWeek, getOpenStatus, hoursToRows, rowsToHours } from "./opening-hours";

// Local-time dates, because opening hours are read in the device's time zone.
// Thursday 10 December 2026 … Sunday 13 December 2026.
const thu = (h: number, m = 0) => new Date(2026, 11, 10, h, m);
const fri = (h: number, m = 0) => new Date(2026, 11, 11, h, m);
const sat = (h: number, m = 0) => new Date(2026, 11, 12, h, m);

const BAR = "Mo-Th 16:00-01:00; Fr,Sa 16:00-02:00; Su off";

describe("getOpenStatus", () => {
  it("is open in the evening and says when it closes", async () => {
    const s = await getOpenStatus(BAR, fri(21));
    expect(s?.isOpen).toBe(true);
    expect(s?.label).toBe("Open now · closes 2 AM");
  });

  it("handles hours that run past midnight", async () => {
    const s = await getOpenStatus(BAR, sat(1, 30)); // Friday night's hours, still going
    expect(s?.isOpen).toBe(true);
    expect(s?.label).toBe("Open now · closes 2 AM");
  });

  it("is closed in the morning and says when it opens", async () => {
    const s = await getOpenStatus(BAR, fri(10));
    expect(s?.isOpen).toBe(false);
    expect(s?.label).toBe("Closed · opens 4 PM");
  });

  it("names the day when it next opens on another day", async () => {
    const s = await getOpenStatus(BAR, new Date(2026, 11, 13, 12)); // Sunday: closed all day
    expect(s?.label).toBe("Closed · opens tomorrow 4 PM");
  });

  it("builds a Monday-first weekly table", async () => {
    const s = await getOpenStatus(BAR, thu(12));
    // OSM rule: a later rule for a day replaces that whole day, including the previous night's
    // hours past midnight. So "Fr,Sa …" cuts Thursday at midnight and "Su off" cuts Saturday.
    expect(s?.weekly.map((d) => `${d.day} ${d.text}`)).toEqual([
      "Mon 4 PM – 1 AM",
      "Tue 4 PM – 1 AM",
      "Wed 4 PM – 1 AM",
      "Thu 4 PM – 12 AM",
      "Fri 4 PM – 2 AM",
      "Sat 4 PM – 12 AM",
      "Sun Closed",
    ]);
    expect(s?.weekly.find((d) => d.isToday)?.day).toBe("Thu");
  });

  it("understands 24/7", async () => {
    const s = await getOpenStatus("24/7", thu(3));
    expect(s?.label).toBe("Open 24 hours");
    expect(s?.weekly.every((d) => d.text === "Open 24 hours")).toBe(true);
  });

  it("returns null for missing or unreadable hours", async () => {
    expect(await getOpenStatus(null)).toBeNull();
    expect(await getOpenStatus("")).toBeNull();
    expect(await getOpenStatus("ask the bartender!!")).toBeNull();
  });
});

describe("editing hours a day at a time", () => {
  it("writes rows as hours the parser reads back the same", async () => {
    const rows = closedWeek();
    rows[4] = { open: true, from: "18:00", to: "02:00" };
    rows[5] = { open: true, from: "12:00", to: "00:00" };
    const hours = rowsToHours(rows);
    expect(hours).toBe("Fr 18:00-02:00, Sa 12:00-24:00");
    expect(await hoursToRows(hours)).toEqual(rows);
    expect(rowsToHours(closedWeek())).toBeNull();
  });

  it("starts from OpenStreetMap-style hours, and from nothing for hours it can't read", async () => {
    const rows = await hoursToRows("Mo-Th 16:00-01:00, Fr,Sa 16:00-02:00");
    expect(rows.map((r) => (r.open ? `${r.from}-${r.to}` : "off"))).toEqual([
      "16:00-01:00",
      "16:00-01:00",
      "16:00-01:00",
      "16:00-01:00",
      "16:00-02:00",
      "16:00-02:00",
      "off",
    ]);
    expect(await hoursToRows("whenever")).toEqual(closedWeek());
  });
});
