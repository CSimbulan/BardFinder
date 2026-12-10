"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useState } from "react";
import { EVENTS_BETWEEN_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { showDate, showLongDay, showTime } from "@/lib/events";
import { torontoDay } from "@/lib/toronto-time";
import { EventCardSkeleton, mainGenre, priceColor, priceText, type ShowEvent } from "./shared";
import { GoingChips } from "./WhoIsGoing";

// The Calendar, ported from the old app: a month of Toronto days with a dot per show, and the
// chosen day's shows underneath. Days are Toronto's, whatever the viewer's time zone.

const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
/** A "YYYY-MM-DD" day at noon UTC: the same date in Toronto, for formatting. */
const noonOf = (day: string) => new Date(`${day}T12:00:00Z`);

const monthTitle = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function CalendarScreen() {
  const today = torontoDay();
  const [year, month] = today.split("-").map(Number) as [number, number];
  const [current, setCurrent] = useState({ year, month: month - 1 });
  const [selectedDay, setSelectedDay] = useState(today);

  const daysInMonth = new Date(Date.UTC(current.year, current.month + 1, 0)).getUTCDate();
  const startDay = new Date(Date.UTC(current.year, current.month, 1)).getUTCDay();
  const first = dayOf(current.year, current.month, 1);
  const last = dayOf(current.year, current.month, daysInMonth);

  const { data, loading } = useQuery(EVENTS_BETWEEN_QUERY, {
    variables: { from: first, to: last },
  });

  const byDay = new Map<string, ShowEvent[]>();
  for (const e of data?.eventsBetween ?? []) {
    const day = showDate(e.startsAt);
    byDay.set(day, [...(byDay.get(day) ?? []), e]);
  }

  const moveMonth = (by: number) =>
    setCurrent(({ year: y, month: m }) => {
      const next = new Date(Date.UTC(y, m + by, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });

  // The selected day's shows (it may be in another month than the one showing).
  const selectedInMonth = selectedDay >= first && selectedDay <= last;
  const { data: dayData, loading: dayLoading } = useQuery(EVENTS_BETWEEN_QUERY, {
    variables: { from: selectedDay, to: selectedDay },
    skip: selectedInMonth,
  });
  const selectedEvents = selectedInMonth
    ? (byDay.get(selectedDay) ?? [])
    : (dayData?.eventsBetween ?? []);
  const listLoading = selectedInMonth ? loading : dayLoading;

  const navButton = {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "50%",
    width: 36,
    height: 36,
    color: "white",
    cursor: "pointer",
    fontSize: "1rem",
  } as const;

  return (
    <div style={{ padding: "1rem 1rem 6rem", maxWidth: 700, margin: "0 auto" }}>
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <h1
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "1.8rem",
          }}
        >
          📅 Calendar
        </h1>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "13px" }}>
          Toronto live music schedule
        </p>
      </div>

      {/* Month navigation */}
      <div
        style={{
          background: "rgba(10,10,30,0.85)",
          border: "1px solid rgba(34,211,238,0.2)",
          borderRadius: "1.25rem",
          padding: "1.25rem",
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <button
            type="button"
            aria-label="Previous Month"
            onClick={() => moveMonth(-1)}
            style={navButton}
          >
            ←
          </button>
          <h2
            aria-live="polite"
            style={{ color: "white", fontFamily: "Poppins,sans-serif", fontWeight: 800, margin: 0 }}
          >
            {monthTitle.format(noonOf(first))}
          </h2>
          <button
            type="button"
            aria-label="Next Month"
            onClick={() => moveMonth(1)}
            style={navButton}
          >
            →
          </button>
        </div>

        {/* Day headers */}
        <div
          aria-hidden
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: 4,
            marginBottom: 8,
          }}
        >
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <div
              key={d}
              style={{
                textAlign: "center",
                color: "rgba(255,255,255,0.3)",
                fontSize: "11px",
                fontWeight: 700,
                padding: "4px",
              }}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
          {Array.from({ length: startDay }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((date) => {
            const day = dayOf(current.year, current.month, date);
            const events = byDay.get(day) ?? [];
            const selected = day === selectedDay;
            const isToday = day === today;
            return (
              <button
                key={day}
                type="button"
                aria-pressed={selected}
                aria-label={`${showLongDay(noonOf(day))}, ${events.length} show${events.length !== 1 ? "s" : ""}`}
                onClick={() => setSelectedDay(day)}
                style={{
                  position: "relative",
                  padding: "6px 2px",
                  borderRadius: "0.5rem",
                  border: selected
                    ? "2px solid #22d3ee"
                    : isToday
                      ? "2px solid rgba(251,191,36,0.5)"
                      : "2px solid transparent",
                  background: selected ? "rgba(34,211,238,0.2)" : "transparent",
                  color: isToday ? "#fbbf24" : "white",
                  fontWeight: isToday || selected ? 800 : 400,
                  fontSize: "13px",
                  cursor: "pointer",
                  textAlign: "center",
                }}
              >
                {date}
                {events.length > 0 && (
                  <div style={{ display: "flex", justifyContent: "center", gap: 2, marginTop: 2 }}>
                    {events.slice(0, 3).map((e) => (
                      <div
                        key={e.id}
                        style={{ width: 4, height: 4, borderRadius: "50%", background: "#22d3ee" }}
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day events */}
      <div>
        <h2
          style={{
            color: "rgba(255,255,255,0.5)",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.1em",
            marginBottom: 10,
          }}
        >
          {selectedDay === today ? "🎵 TODAY — " : ""}
          {showLongDay(noonOf(selectedDay)).toUpperCase()}
          {listLoading ? "" : ` (${selectedEvents.length} SHOWS)`}
        </h2>

        {listLoading ? (
          <EventCardSkeleton />
        ) : selectedEvents.length === 0 ? (
          <div
            style={{
              background: "rgba(10,10,30,0.85)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: "1.25rem",
              padding: "2rem",
              textAlign: "center",
            }}
          >
            <p style={{ color: "rgba(255,255,255,0.3)", fontWeight: 700 }}>No shows this day</p>
            <p style={{ color: "rgba(255,255,255,0.2)", fontSize: "13px" }}>
              Check another date or browse Discover
            </p>
          </div>
        ) : (
          selectedEvents.map((e) => {
            const genre = mainGenre(e);
            return (
              <Link key={e.id} href={`/venue/${e.venue.id}`} style={{ textDecoration: "none" }}>
                <div
                  style={{
                    background: "rgba(10,10,30,0.85)",
                    border: "1px solid rgba(34,211,238,0.15)",
                    borderRadius: "1rem",
                    padding: "12px 14px",
                    marginBottom: 8,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <p
                      style={{
                        color: "white",
                        fontWeight: 700,
                        margin: "0 0 2px",
                        fontFamily: "Poppins,sans-serif",
                      }}
                    >
                      {e.artistName}
                    </p>
                    <p
                      style={{
                        color: "rgba(255,255,255,0.4)",
                        margin: "0 0 3px",
                        fontSize: "12px",
                      }}
                    >
                      {e.venue.name} · {showTime(e.startsAt)}
                    </p>
                    {genre && (
                      <span
                        style={{
                          background: "rgba(34,211,238,0.1)",
                          border: "1px solid rgba(34,211,238,0.2)",
                          borderRadius: 999,
                          padding: "1px 8px",
                          fontSize: "10px",
                          color: "#22d3ee",
                          fontWeight: 700,
                          textTransform: "capitalize",
                        }}
                      >
                        {genreLabel(genre)}
                      </span>
                    )}
                    <GoingChips event={e} interactive={false} style={{ marginTop: 6 }} />
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <p
                      style={{
                        color: priceColor(e),
                        fontWeight: 800,
                        margin: "0 0 4px",
                        fontSize: "14px",
                      }}
                    >
                      {priceText(e, "🆓 Free")}
                    </p>
                    <span style={{ color: "#22d3ee", fontSize: "12px" }}>→</span>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
