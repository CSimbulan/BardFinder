"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CLAIM_QUEST, DAILY_QUESTS_QUERY } from "@/client/operations";
import { soundError, soundTrophy, soundXP } from "@/client/sounds";
import { streakFlame } from "@/lib/check-ins";
import { addDays, torontoDay, torontoTime } from "@/lib/toronto-time";

// The Profile page's Daily Quests card and streak badge, carried over from the old app's
// DailyQuests.jsx and StreakSystem.jsx. The server picks the quests and checks them: each shows
// its progress, and Complete appears once it's done. Quests reset at midnight in Toronto.

/** "5h 12m" until the next Toronto midnight. */
function untilReset(now: Date) {
  const midnight = torontoTime(addDays(torontoDay(now), 1), "00:00");
  const diff = Math.max(0, midnight.getTime() - now.getTime());
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  return `${h}h ${m}m`;
}

export function DailyQuests() {
  // Progress changes elsewhere (check-ins, RSVPs), so ask again each time the card shows.
  const { data } = useQuery(DAILY_QUESTS_QUERY, { fetchPolicy: "cache-and-network" });
  const [claim] = useMutation(CLAIM_QUEST);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const quests = data?.me?.dailyQuests;
  if (!quests) return null;
  const allDone = quests.every((q) => q.completed);

  const complete = async (id: string) => {
    if (claiming) return;
    setClaiming(id);
    setError(null);
    try {
      const { data: result } = await claim({ variables: { questId: id } });
      soundXP();
      if (result?.claimQuest.dailyQuests.every((q) => q.completed)) soundTrophy();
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
        background: "rgba(10,10,30,0.9)",
        border: "1px solid rgba(251,191,36,0.2)",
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
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              margin: 0,
              fontSize: "1rem",
            }}
          >
            Daily Quests
          </h2>
        </div>
        <div
          style={{
            background: "rgba(251,191,36,0.1)",
            border: "1px solid rgba(251,191,36,0.2)",
            borderRadius: 999,
            padding: "3px 10px",
          }}
        >
          <span style={{ color: "#fbbf24", fontSize: "10px", fontWeight: 700 }}>
            Resets in {untilReset(now)}
          </span>
        </div>
      </div>

      {allDone ? (
        <div style={{ textAlign: "center", padding: "1rem" }}>
          <div aria-hidden="true" style={{ fontSize: "2rem", marginBottom: 8 }}>
            🎉
          </div>
          <p
            style={{
              color: "#fbbf24",
              fontWeight: 800,
              margin: "0 0 4px",
              fontFamily: "Poppins,sans-serif",
            }}
          >
            All done for today!
          </p>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: 0 }}>
            Come back tomorrow for new quests
          </p>
        </div>
      ) : (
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
                  background: done ? "rgba(34,197,94,0.08)" : "rgba(255,255,255,0.03)",
                  border: `1px solid ${done ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.06)"}`,
                  borderRadius: "0.875rem",
                  transition: "all 0.3s",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "10px",
                    background: done ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.05)",
                    border: `1px solid ${done ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.08)"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.1rem",
                    flexShrink: 0,
                    color: "#86efac",
                  }}
                >
                  {done ? "✓" : q.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      color: done ? "#86efac" : "white",
                      fontWeight: 700,
                      margin: "0 0 2px",
                      fontSize: "13px",
                      textDecoration: done ? "line-through" : "none",
                      opacity: done ? 0.7 : 1,
                    }}
                  >
                    {q.title}
                    {done && <span className="sr-only"> (completed)</span>}
                  </p>
                  <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
                    {q.description}
                  </p>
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
                  <span style={{ color: "#fbbf24", fontWeight: 800, fontSize: "12px" }}>
                    +{q.xp} XP
                  </span>
                  {ready && (
                    <button
                      type="button"
                      onClick={() => complete(q.id)}
                      disabled={claiming !== null}
                      aria-label={`Complete ${q.title}`}
                      style={{
                        background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
                        border: "none",
                        borderRadius: 999,
                        padding: "3px 10px",
                        color: "white",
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
                      style={{ color: "rgba(255,255,255,0.35)", fontSize: "10px", fontWeight: 700 }}
                    >
                      {q.progress}/{q.goal}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p
          role="alert"
          style={{ color: "#fca5a5", fontSize: "12px", fontWeight: 600, margin: "10px 0 0" }}
        >
          {error}
        </p>
      )}
    </section>
  );
}

/** "🔥 3 weeks streak" beside the level bar; nothing until there's a streak. */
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
            ? "linear-gradient(135deg,rgba(239,68,68,0.2),rgba(251,191,36,0.15))"
            : "rgba(255,255,255,0.06)",
        border: `1px solid ${streak >= 4 ? "rgba(239,68,68,0.4)" : "rgba(255,255,255,0.1)"}`,
        borderRadius: 999,
        padding: "4px 12px",
      }}
    >
      <span aria-hidden="true" style={{ fontSize: "1rem" }}>
        {streakFlame(streak)}
      </span>
      <span
        style={{
          fontFamily: "Poppins,sans-serif",
          fontWeight: 800,
          color: "white",
          fontSize: "13px",
        }}
      >
        {streak}
      </span>
      <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px", fontWeight: 600 }}>
        week{streak !== 1 ? "s" : ""} streak
      </span>
    </div>
  );
}
