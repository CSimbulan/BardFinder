import { describe, expect, it } from "vitest";
import { dayStreak, streakFlame, weekOf, weekStreak } from "./check-ins";
import {
  periodEnd,
  periodStart,
  pickQuests,
  questById,
  questProgress,
  QUESTS,
  type QuestFacts,
} from "./quests";

describe("week streaks", () => {
  it("starts weeks on Sunday", () => {
    expect(weekOf("2026-12-09")).toBe("2026-12-06"); // a Wednesday
    expect(weekOf("2026-12-06")).toBe("2026-12-06"); // a Sunday
    expect(weekOf("2026-12-05")).toBe("2026-11-29"); // a Saturday
  });

  it("counts weeks in a row, from this week or, while it has none, last week", () => {
    const today = "2026-12-09";
    expect(weekStreak([], today)).toBe(0);
    expect(weekStreak(["2026-12-07"], today)).toBe(1);
    expect(weekStreak(["2026-12-07", "2026-12-01", "2026-11-24"], today)).toBe(3);
    // Nothing yet this week: last week's run still counts.
    expect(weekStreak(["2026-12-01", "2026-11-24"], today)).toBe(2);
    // A gap ends it.
    expect(weekStreak(["2026-12-07", "2026-11-24"], today)).toBe(1);
    expect(weekStreak(["2026-11-24"], today)).toBe(0);
  });

  it("picks the old badge", () => {
    expect([1, 2, 4, 8].map(streakFlame)).toEqual(["🎵", "✨", "🔥", "🌟"]);
  });
});

describe("day streaks", () => {
  it("counts days in a row ending on a day", () => {
    const days = ["2026-12-09", "2026-12-08", "2026-12-07", "2026-12-05"];
    expect(dayStreak(days, "2026-12-09")).toBe(3);
    expect(dayStreak(days, "2026-12-06")).toBe(0);
    expect(dayStreak(days, "2026-12-05")).toBe(1);
  });
});

describe("quests", () => {
  it("has daily, weekly and monthly periods in Toronto days", () => {
    expect(periodStart("DAILY", "2026-12-09")).toBe("2026-12-09");
    expect(periodEnd("DAILY", "2026-12-09")).toBe("2026-12-10");
    expect(periodStart("WEEKLY", "2026-12-09")).toBe("2026-12-06"); // Sunday
    expect(periodEnd("WEEKLY", "2026-12-09")).toBe("2026-12-13");
    expect(periodStart("MONTHLY", "2026-12-09")).toBe("2026-12-01");
    expect(periodEnd("MONTHLY", "2026-12-09")).toBe("2027-01-01");
    expect(periodEnd("MONTHLY", "2027-02-28")).toBe("2027-03-01");
  });

  it("gives everyone the same light daily quests, and going-out ones weekly and monthly", () => {
    const daily = pickQuests("DAILY", "user-a", "2026-12-09").map((q) => q.id);
    expect(daily).toEqual(["daily_open", "daily_outfit", "daily_rsvp"]);
    expect(pickQuests("DAILY", "user-b", "2026-12-10").map((q) => q.id)).toEqual(daily);
    for (const cadence of ["WEEKLY", "MONTHLY"] as const) {
      const picks = pickQuests(cadence, "user-a", "2026-12-09");
      expect(picks).toHaveLength(3);
      expect(new Set(picks.map((q) => q.id)).size).toBe(3);
      expect(picks.every((q) => q.cadence === cadence)).toBe(true);
    }
    // No check-in quest is daily any more.
    expect(QUESTS.filter((q) => q.cadence === "DAILY").some((q) => q.metric === "checkIns")).toBe(
      false,
    );
  });

  it("keeps a pick all period, and changes it between periods and players", () => {
    const week = pickQuests("WEEKLY", "user-a", "2026-12-07");
    expect(pickQuests("WEEKLY", "user-a", "2026-12-12")).toEqual(week);
    const picks = new Set<string>();
    for (let w = 0; w < 20; w++) {
      const day = `2026-${String((w % 12) + 1).padStart(2, "0")}-${String((w % 4) * 7 + 1).padStart(2, "0")}`;
      picks.add(
        pickQuests("WEEKLY", `user-${w}`, day)
          .map((q) => q.id)
          .join(),
      );
    }
    expect(picks.size).toBeGreaterThan(5);
  });

  it("works out progress from what the server records over the period", () => {
    const none: QuestFacts = {
      checkIns: 0,
      checkInDays: [],
      newVenues: 0,
      rsvps: 0,
      buskersSpotted: 0,
      genreAdded: false,
      lookChanged: false,
    };
    const progress = (id: string, facts: Partial<QuestFacts>) =>
      questProgress(questById(id)!, { ...none, ...facts });

    expect(progress("daily_open", {})).toBe(1);
    expect(progress("daily_outfit", {})).toBe(0);
    expect(progress("daily_outfit", { lookChanged: true })).toBe(1);
    expect(progress("daily_rsvp", { rsvps: 3 })).toBe(1);

    expect(progress("week_two_shows", { checkIns: 1 })).toBe(1);
    expect(progress("week_two_shows", { checkIns: 5 })).toBe(2);
    expect(progress("week_two_nights", { checkIns: 2, checkInDays: ["2026-12-09"] })).toBe(1);
    expect(progress("week_two_nights", { checkInDays: ["2026-12-09", "2026-12-11"] })).toBe(2);
    expect(progress("week_new_venue", { newVenues: 2 })).toBe(1);
    expect(progress("week_genre", { genreAdded: true })).toBe(1);

    // Every Week counts distinct Sunday-to-Saturday weeks.
    const days = ["2026-12-01", "2026-12-05", "2026-12-07", "2026-12-15"];
    expect(progress("month_every_week", { checkInDays: days })).toBe(3);
    expect(progress("month_every_week", { checkInDays: [...days, "2026-12-27"] })).toBe(4);
    expect(progress("month_buskers", { buskersSpotted: 2 })).toBe(2);
  });
});
