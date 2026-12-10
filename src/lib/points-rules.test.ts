import { describe, expect, it } from "vitest";
import { dayStreak, streakFlame, weekOf, weekStreak } from "./check-ins";
import { dailyQuests, questById, questProgress, QUESTS, type QuestFacts } from "./quests";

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

describe("daily quests", () => {
  it("gives each player three different quests, the same all day", () => {
    const today = dailyQuests("user-a", "2026-12-09");
    expect(today).toHaveLength(3);
    expect(new Set(today.map((q) => q.id)).size).toBe(3);
    expect(dailyQuests("user-a", "2026-12-09")).toEqual(today);
  });

  it("changes the pick between days and players", () => {
    const picks = new Set<string>();
    for (let d = 1; d <= 20; d++) {
      const day = `2026-12-${String(d).padStart(2, "0")}`;
      picks.add(
        dailyQuests("user-a", day)
          .map((q) => q.id)
          .join(),
      );
      picks.add(
        dailyQuests(`user-${d}`, "2026-12-09")
          .map((q) => q.id)
          .join(),
      );
    }
    expect(picks.size).toBeGreaterThan(5);
    // Every quest turns up somewhere.
    const seen = new Set([...picks].flatMap((p) => p.split(",")));
    expect(seen.size).toBe(QUESTS.length);
  });

  it("works out progress from what the server records", () => {
    const today = "2026-12-09";
    const none: QuestFacts = {
      checkInDays: [],
      newVenuesToday: 0,
      rsvpsToday: 0,
      genreAddedToday: false,
      buskersSpottedToday: 0,
    };
    const progress = (id: string, facts: Partial<QuestFacts>) =>
      questProgress(questById(id)!, { ...none, ...facts }, today);

    expect(progress("checkin_tonight", {})).toBe(0);
    expect(progress("checkin_tonight", { checkInDays: [today] })).toBe(1);
    expect(progress("checkin_tonight", { checkInDays: ["2026-12-08"] })).toBe(0);

    expect(progress("rsvp_two", { rsvpsToday: 1 })).toBe(1);
    expect(progress("rsvp_two", { rsvpsToday: 4 })).toBe(2);

    expect(progress("visit_new_venue", { newVenuesToday: 2 })).toBe(1);
    expect(progress("add_genre", { genreAddedToday: true })).toBe(1);
    expect(progress("spot_busker", {})).toBe(0);
    expect(progress("spot_busker", { buskersSpottedToday: 3 })).toBe(1);

    // The 3-day streak needs today: yesterday's run shows as progress but can't finish it.
    const run = ["2026-12-08", "2026-12-07", "2026-12-06", "2026-12-05"];
    expect(progress("checkin_3_days", { checkInDays: run })).toBe(2);
    expect(progress("checkin_3_days", { checkInDays: ["2026-12-08"] })).toBe(1);
    expect(progress("checkin_3_days", { checkInDays: [today, "2026-12-08"] })).toBe(2);
    expect(progress("checkin_3_days", { checkInDays: [today, ...run] })).toBe(3);
  });
});
