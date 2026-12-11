"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CLAIM_QUEST, DAILY_QUESTS_QUERY } from "@/client/operations";
import { soundError, soundTrophy, soundXP } from "@/client/sounds";
import { streakFlame } from "@/lib/check-ins";
import { periodEnd, type Cadence } from "@/lib/quests";
import { torontoDay, torontoTime } from "@/lib/toronto-time";

// The Profile page's Quests card and streak badge, carried over from the old app's
// DailyQuests.jsx and StreakSystem.jsx. Light quests every day, and going-out quests each week
// and month, in tabs. The server picks the quests and checks them: each shows its progress, and
// Complete appears once it's done. Periods end at midnight in Toronto.

const TABS: { cadence: Cadence; label: string; doneTitle: string; doneNext: string }[] = [
  {
    cadence: "DAILY",
    label: "Daily",
    doneTitle: "All done for today!",
    doneNext: "Come back tomorrow for new quests",
  },
  {
    cadence: "WEEKLY",
    label: "Weekly",
    doneTitle: "All done this week!",
    doneNext: "New quests on Sunday",
  },
  {
    cadence: "MONTHLY",
    label: "Monthly",
    doneTitle: "All done this month!",
    doneNext: "New quests on the 1st",
  },
];

/** "5h 12m" (or "3d 4h") until the period ends. */
export function untilReset(cadence: Cadence, now: Date) {
  const end = torontoTime(periodEnd(cadence, torontoDay(now)), "00:00");
  const diff = Math.max(0, end.getTime() - now.getTime());
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}

export function DailyQuests() {
  // Progress changes elsewhere (check-ins, RSVPs), so ask again each time the card shows.
  const { data } = useQuery(DAILY_QUESTS_QUERY, { fetchPolicy: "cache-and-network" });
  const [claim] = useMutation(CLAIM_QUEST);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState<Cadence>("DAILY");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const me = data?.me;
  if (!me) return null;
  const lists: Record<Cadence, typeof me.dailyQuests> = {
    DAILY: me.dailyQuests,
    WEEKLY: me.weeklyQuests,
    MONTHLY: me.monthlyQuests,
  };
  // Finished quests stay on the list, greyed out, below the rest until the period resets.
  const quests = [...lists[tab]].sort((a, b) => Number(a.completed) - Number(b.completed));
  const resetsIn = untilReset(tab, now);
  const current = TABS.find((t) => t.cadence === tab)!;
  const allDone = quests.every((q) => q.completed);
  const readyIn = (cadence: Cadence) =>
    lists[cadence].filter((q) => !q.completed && q.progress >= q.goal).length;

  const complete = async (id: string) => {
    if (claiming) return;
    setClaiming(id);
    setError(null);
    try {
      const { data: result } = await claim({ variables: { questId: id } });
      soundXP();
      const after = result?.claimQuest;
      const list =
        tab === "DAILY"
          ? after?.dailyQuests
          : tab === "WEEKLY"
            ? after?.weeklyQuests
            : after?.monthlyQuests;
      if (list?.every((q) => q.completed)) soundTrophy();
    } catch (err) {
      setError(errorMessage(err));
      soundError();
    } finally {
      setClaiming(null);
    }
  };

  return (
    <section
      aria-labelledby="daily-quests-title"
      style={{
        background: "rgba(251,244,227,0.9)",
        border: "2px solid #241c2b",
        borderRadius: "1.25rem",
        padding: "1.25rem",
        marginBottom: 14,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span aria-hidden="true" style={{ fontSize: "1.2rem" }}>
            ⚡
          </span>
          <h2
            id="daily-quests-title"
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 900,
              color: "#241c2b",
              margin: 0,
              fontSize: "1rem",
            }}
          >
            Quests
          </h2>
        </div>
        <div
          style={{
            background: "rgba(242,209,132,0.1)",
            border: "2px solid #241c2b",
            borderRadius: 999,
            padding: "3px 10px",
          }}
        >
          <span style={{ color: "#8a6410", fontSize: "10px", fontWeight: 700 }}>
            Resets in {untilReset(tab, now)}
          </span>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Quest period"
        style={{ display: "flex", gap: 6, marginBottom: 12 }}
      >
        {TABS.map((t) => {
          const on = t.cadence === tab;
          const ready = readyIn(t.cadence);
          return (
            <button
              key={t.cadence}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.cadence)}
              style={{
                flex: 1,
                padding: "6px 4px",
                borderRadius: 999,
                fontSize: "12px",
                fontWeight: 700,
                fontFamily: "inherit",
                cursor: "pointer",
                border: `1px solid ${on ? "#f2d184" : "rgba(36,28,43,0.12)"}`,
                background: on ? "rgba(242,209,132,0.18)" : "rgba(36,28,43,0.03)",
                color: on ? "#8a6410" : "#241c2b",
              }}
            >
              {t.label}
              {ready > 0 && (
                <span
                  aria-label={`, ${ready} ready`}
                  style={{
                    marginLeft: 6,
                    background: "#efb187",
                    color: "#241c2b",
                    borderRadius: 999,
                    padding: "0 6px",
                    fontSize: "10px",
                  }}
                >
                  {ready}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {allDone && (
        <div style={{ textAlign: "center", padding: "0.5rem 1rem 1rem" }}>
          <div aria-hidden="true" style={{ fontSize: "2rem", marginBottom: 8 }}>
            🎉
          </div>
          <p
            style={{
              color: "#8a6410",
              fontWeight: 800,
              margin: "0 0 4px",
              fontFamily: "'Space Mono', monospace",
            }}
          >
            {current.doneTitle}
          </p>
          <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>{current.doneNext}</p>
        </div>
      )}
      <ul style={{ display: "flex", flexDirection: "column", gap: 8, margin: 0, padding: 0 }}>
        {quests.map((q) => {
          const done = q.completed;
          const ready = !done && q.progress >= q.goal;
          return (
            <li
              key={q.id}
              style={{
                listStyle: "none",
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 12px",
                background: done ? "rgba(36,28,43,0.02)" : "rgba(36,28,43,0.03)",
                border: `1px solid ${done ? "rgba(36,28,43,0.05)" : "rgba(36,28,43,0.06)"}`,
                borderRadius: "0.875rem",
                transition: "all 0.3s",
                // Greyed out until it resets.
                filter: done ? "grayscale(1)" : undefined,
                opacity: done ? 0.45 : 1,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "10px",
                  background: "#fbf4e3",
                  border: "2px solid #241c2b",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.1rem",
                  flexShrink: 0,
                  color: "#241c2b",
                }}
              >
                {done ? "✓" : q.icon}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    color: done ? "#241c2b" : "#241c2b",
                    fontWeight: 700,
                    margin: "0 0 2px",
                    fontSize: "13px",
                    textDecoration: done ? "line-through" : "none",
                  }}
                >
                  {q.title}
                  {done && <span className="sr-only"> (completed)</span>}
                </p>
                <p style={{ color: "#5d5163", fontSize: "11px", margin: 0 }}>{q.description}</p>
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <span style={{ fontWeight: 800, fontSize: "13px" }}>+{q.xp} XP</span>
                <span style={{ color: "#8a6410", fontWeight: 800, fontSize: "13px" }}>
                  +{q.xp} pts
                </span>
                {done && (
                  <span style={{ color: "#5d5163", fontSize: "10px", fontWeight: 700 }}>
                    Back in {resetsIn}
                  </span>
                )}
                {ready && (
                  <button
                    type="button"
                    onClick={() => complete(q.id)}
                    disabled={claiming !== null}
                    aria-label={`Complete ${q.title}`}
                    style={{
                      background: "#f2d184",
                      border: "none",
                      borderRadius: 999,
                      padding: "3px 10px",
                      color: "#241c2b",
                      fontWeight: 700,
                      fontSize: "10px",
                      cursor: "pointer",
                      opacity: claiming === q.id ? 0.7 : 1,
                    }}
                  >
                    Complete
                  </button>
                )}
                {!done && !ready && (
                  <span
                    aria-label={`${q.progress} of ${q.goal} done`}
                    style={{ color: "#5d5163", fontSize: "10px", fontWeight: 700 }}
                  >
                    {q.progress}/{q.goal}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p
          role="alert"
          style={{ color: "#a83a2a", fontSize: "12px", fontWeight: 600, margin: "10px 0 0" }}
        >
          {error}
        </p>
      )}
    </section>
  );
}

/** "3 weeks streak" beside the level bar; nothing until there's a streak. */
export function StreakBadge() {
  const { data } = useQuery(DAILY_QUESTS_QUERY, { fetchPolicy: "cache-only" });
  const streak = data?.me?.profile?.weekStreak ?? 0;
  if (streak === 0) return null;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        marginBottom: 8,
        background:
          streak >= 4
            ? "linear-gradient(135deg,rgba(242,178,166,0.2),rgba(242,209,132,0.15))"
            : "rgba(36,28,43,0.06)",
        border: `1px solid ${streak >= 4 ? "rgba(242,178,166,0.4)" : "rgba(36,28,43,0.1)"}`,
        borderRadius: 999,
        padding: "4px 12px",
      }}
    >
      <span aria-hidden="true" style={{ fontSize: "1rem" }}>
        {streakFlame(streak)}
      </span>
      <span
        style={{
          fontFamily: "'Space Mono', monospace",
          fontWeight: 800,
          color: "#241c2b",
          fontSize: "13px",
        }}
      >
        {streak}
      </span>
      <span style={{ color: "#5d5163", fontSize: "11px", fontWeight: 600 }}>
        week{streak !== 1 ? "s" : ""} streak
      </span>
    </div>
  );
}
