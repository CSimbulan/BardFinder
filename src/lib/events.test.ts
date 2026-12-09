import { describe, expect, it } from "vitest";
import {
  eventInputError,
  genreColor,
  priceLabel,
  showDate,
  showDay,
  showLongDay,
  showTime,
  torontoClock,
  type EventInput,
} from "./events";

// 2026-12-10 02:30 UTC is still Wednesday Dec 9 in Toronto (9:30 PM).
const LATE = "2026-12-10T02:30:00.000Z";

describe("showing shows", () => {
  it("uses Toronto's clock and calendar", () => {
    expect(showTime(LATE)).toBe("9:30 PM");
    expect(showDay(LATE)).toBe("Wed Dec 9");
    expect(showDay(LATE, { comma: true })).toBe("Wed, Dec 9");
    expect(showLongDay(LATE)).toBe("Wednesday, December 9");
    expect(showDate(LATE)).toBe("2026-12-09");
    expect(torontoClock(LATE)).toBe("21:30");
    expect(torontoClock("2026-12-10T05:05:00.000Z")).toBe("00:05");
  });

  it("writes prices like the old app", () => {
    expect(priceLabel(2000)).toBe("$20");
    expect(priceLabel(1250)).toBe("$12.50");
    expect(priceLabel(0)).toBe("$0");
    expect(priceLabel(null)).toBe("");
  });

  it("colours genres, cyan for unknown ones", () => {
    expect(genreColor("rock")).toBe("#ef4444");
    expect(genreColor("polka")).toBe("#22d3ee");
    expect(genreColor(undefined)).toBe("#22d3ee");
  });
});

describe("the event form", () => {
  const form: EventInput = {
    venueId: "v1",
    title: "Night",
    artistName: "Band",
    date: "2026-12-09",
    startTime: "21:00",
    genre: "jazz",
    price: 0,
  };

  it("accepts a minimal form and says what's wrong first", () => {
    expect(eventInputError(form, "2026-12-09")).toBeNull();
    expect(eventInputError({ ...form, venueId: "" }, "2026-12-09")).toBe(
      "Pick a venue from the list",
    );
    expect(eventInputError({ ...form, price: Number.NaN }, "2026-12-09")).toBe(
      "Enter a price (0 for free)",
    );
    expect(eventInputError(form, "2026-12-10")).toBe("Pick today or a later date");
  });
});
