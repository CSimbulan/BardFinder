import { describe, expect, it } from "vitest";
import {
  admissionOf,
  eventInputError,
  eventInputSchema,
  genreColor,
  priceLabel,
  showDate,
  showIsOn,
  showDay,
  showLongDay,
  showTime,
  showWindow,
  torontoClock,
  type EventInput,
} from "./events";
import { setStart } from "./artists";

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
    endTime: "23:30",
    genre: "jazz",
    admission: "FREE",
    price: 0,
  };

  it("accepts a minimal form and says what's wrong first", () => {
    expect(eventInputError(form, "2026-12-09")).toBeNull();
    expect(eventInputError({ ...form, venueId: "" }, "2026-12-09")).toBe(
      "Pick a venue from the list",
    );
    expect(eventInputError({ ...form, price: Number.NaN }, "2026-12-09")).toBe("Enter a price");
    expect(eventInputError({ ...form, endTime: "" }, "2026-12-09")).toBe("Pick an end time");
    expect(eventInputError(form, "2026-12-10")).toBe("Pick today or a later date");
  });

  it("needs a price and a ticket link for paid shows, and makes free shows $0", () => {
    const paid = { ...form, admission: "PAID" as const };
    expect(eventInputError({ ...paid, price: 0 }, "2026-12-09")).toBe(
      "Enter the ticket price, or make the show free",
    );
    expect(eventInputError({ ...paid, price: 20 }, "2026-12-09")).toBe(
      "Paid shows need a ticket link",
    );
    expect(
      eventInputError({ ...paid, price: 20, ticketUrl: "https://tix.example/a" }, "2026-12-09"),
    ).toBeNull();
    const free = eventInputSchema("2026-12-09").parse({ ...form, price: 35 });
    expect(free.priceCents).toBe(0);
    expect(admissionOf(0)).toBe("FREE");
    expect(admissionOf(1500)).toBe("PAID");
  });

  it("takes an end before the start as after midnight", () => {
    const late = eventInputSchema("2026-12-09").parse({ ...form, endTime: "01:00" });
    expect(late.endsAt.toISOString()).toBe("2026-12-10T06:00:00.000Z");
  });
});

describe("when a show is on", () => {
  const show = {
    startsAt: new Date("2026-12-10T01:00:00Z"), // 8 pm Toronto
    doorsAt: new Date("2026-12-10T00:00:00Z"), // 7 pm
    endsAt: new Date("2026-12-10T04:00:00Z"), // 11 pm
  };

  it("runs from doors to the end, or four hours from the start", () => {
    expect(showIsOn(show, new Date("2026-12-09T23:59:00Z"))).toBe(false);
    expect(showIsOn(show, new Date("2026-12-10T00:00:00Z"))).toBe(true);
    expect(showIsOn(show, new Date("2026-12-10T04:00:00Z"))).toBe(false);
    const noEnd = { startsAt: show.startsAt };
    expect(showWindow(noEnd).to.toISOString()).toBe("2026-12-10T05:00:00.000Z");
  });

  it("keeps set times inside the show", () => {
    expect(setStart(show, "19:30", 30)).toEqual({ at: new Date("2026-12-10T00:30:00Z") });
    expect(setStart(show, "22:30", 30)).toEqual({ at: new Date("2026-12-10T03:30:00Z") });
    expect(setStart(show, "22:45", 30)).toEqual({
      error: "Sets run between 7:00 PM and 11:00 PM. Pick a time that fits.",
    });
    expect(setStart(show, "18:00", null)).toHaveProperty("error");
    const late = { ...show, endsAt: new Date("2026-12-10T07:00:00Z") }; // 2 am
    expect(setStart(late, "01:00", 45)).toEqual({ at: new Date("2026-12-10T06:00:00Z") });
  });
});
