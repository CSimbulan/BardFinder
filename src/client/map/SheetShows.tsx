"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import {
  artistPath,
  isTonight,
  mainGenre,
  priceText,
  type ShowEvent,
} from "@/client/events/shared";
import { genreLabel } from "@/lib/character";
import { showDay, showTime } from "@/lib/events";

// The bottom sheet's shows, ported from the old map page: a "Live Tonight" strip and tonight's
// list, then (expanded) the next few shows and tonight's full details.

const heading: CSSProperties = {
  color: "rgba(255,255,255,0.35)",
  fontSize: "10px",
  fontWeight: 700,
  letterSpacing: "0.12em",
  marginBottom: 8,
};

const linkButton = (background: string, border: string, color: string): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  padding: "10px",
  background,
  border: `1px solid ${border}`,
  borderRadius: "0.75rem",
  color,
  fontWeight: 700,
  fontSize: "12px",
  textDecoration: "none",
});

/** "Live Tonight" and tonight's shows: always shown. */
export function SheetTonight({ events }: { events: ShowEvent[] }) {
  const tonight = events.filter((e) => isTonight(e));
  if (tonight.length === 0) return null;
  return (
    <>
      {/* Live tonight badge */}
      <div
        style={{
          background: "linear-gradient(135deg,rgba(251,191,36,0.12),rgba(245,158,11,0.08))",
          border: "1px solid rgba(251,191,36,0.25)",
          borderRadius: "1rem",
          padding: "10px 14px",
          marginBottom: 14,
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          aria-hidden
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "rgba(251,191,36,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.1rem",
            flexShrink: 0,
          }}
        >
          🎵
        </div>
        <div>
          <p
            style={{
              color: "#fbbf24",
              fontWeight: 800,
              margin: "0 0 2px",
              fontSize: "11px",
              letterSpacing: "0.08em",
            }}
          >
            LIVE TONIGHT
          </p>
          <p
            style={{ color: "rgba(255,255,255,0.7)", margin: 0, fontSize: "13px", fontWeight: 600 }}
          >
            {tonight.map((e) => e.artistName).join(", ")}
          </p>
        </div>
      </div>

      {/* Tonight's shows */}
      <div style={{ marginBottom: 16 }}>
        <p style={heading}>TONIGHT&apos;S SHOWS</p>
        {tonight.map((e) => (
          <div
            key={e.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              padding: "10px 0",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <Link href={artistPath(e.artistName)} style={{ textDecoration: "none" }}>
                <p style={{ color: "white", fontWeight: 700, margin: 0, fontSize: "14px" }}>
                  {e.artistName}
                </p>
              </Link>
              <p
                style={{
                  color: "rgba(255,255,255,0.4)",
                  margin: 0,
                  fontSize: "11px",
                  textTransform: "capitalize",
                }}
              >
                {showTime(e.startsAt)}
                {mainGenre(e) ? ` · ${genreLabel(mainGenre(e)!)}` : ""}
              </p>
            </div>
            <span
              style={{
                color: e.priceMinCents === 0 ? "#86efac" : "#fbbf24",
                fontWeight: 800,
                fontSize: "14px",
                flexShrink: 0,
              }}
            >
              {priceText(e, "🆓 Free")}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** The expanded sheet's extras: the next five shows, and tonight's full details. */
export function SheetExpanded({ events }: { events: ShowEvent[] }) {
  const tonight = events.filter((e) => isTonight(e));
  const upcoming = events.filter((e) => !isTonight(e)).slice(0, 5);
  return (
    <>
      {/* Expanded: upcoming shows */}
      {upcoming.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <p style={heading}>UPCOMING SHOWS</p>
          {upcoming.map((e) => (
            <div
              key={e.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                padding: "9px 0",
                borderBottom: "1px solid rgba(255,255,255,0.04)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p style={{ color: "white", fontWeight: 700, margin: 0, fontSize: "13px" }}>
                  {e.artistName}
                </p>
                <p style={{ color: "rgba(255,255,255,0.35)", margin: 0, fontSize: "11px" }}>
                  {showDay(e.startsAt)} · {showTime(e.startsAt)}
                </p>
              </div>
              <span
                style={{
                  color: "rgba(255,255,255,0.5)",
                  fontWeight: 700,
                  fontSize: "12px",
                  flexShrink: 0,
                }}
              >
                {priceText(e)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Expanded: full concert details for tonight */}
      {tonight.map((e) => (
        <div
          key={`detail-${e.id}`}
          style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: "1rem",
            padding: "14px",
            marginBottom: 12,
          }}
        >
          <p style={{ ...heading, marginBottom: 10 }}>TONIGHT&apos;S SHOW DETAILS</p>

          {/* Artist */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div
              aria-hidden
              style={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                background: "linear-gradient(135deg,#a855f7,#ec4899)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.3rem",
                flexShrink: 0,
              }}
            >
              🎤
            </div>
            <div>
              <p
                style={{
                  color: "white",
                  fontWeight: 800,
                  margin: 0,
                  fontSize: "15px",
                  fontFamily: "Poppins,sans-serif",
                }}
              >
                {e.artistName}
              </p>
              <p
                style={{
                  color: "rgba(255,255,255,0.4)",
                  margin: 0,
                  fontSize: "11px",
                  textTransform: "capitalize",
                }}
              >
                {mainGenre(e) ? genreLabel(mainGenre(e)!) : ""}
              </p>
            </div>
          </div>

          {/* Show info grid */}
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}
          >
            {(
              [
                ["🕐 Doors", e.doorsAt ? showTime(e.doorsAt) : "TBA"],
                ["🎵 Show", showTime(e.startsAt)],
                ["🎟️ Tickets", priceText(e, "Free")],
                ["🎭 Genre", mainGenre(e) ? genreLabel(mainGenre(e)!) : "Live Music"],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                style={{
                  background: "rgba(255,255,255,0.04)",
                  borderRadius: "0.75rem",
                  padding: "8px 10px",
                }}
              >
                <p
                  style={{
                    color: "rgba(255,255,255,0.35)",
                    fontSize: "10px",
                    fontWeight: 700,
                    margin: "0 0 3px",
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    color: "white",
                    fontWeight: 700,
                    fontSize: "13px",
                    margin: 0,
                    textTransform: "capitalize",
                  }}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>

          {/* Ticket / music links */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {e.ticketUrl && (
              <a
                href={e.ticketUrl}
                target="_blank"
                rel="noreferrer"
                style={linkButton("rgba(251,191,36,0.1)", "rgba(251,191,36,0.25)", "#fbbf24")}
              >
                🎟️ Buy Tickets
              </a>
            )}
            {e.links.spotify && (
              <a
                href={e.links.spotify}
                target="_blank"
                rel="noreferrer"
                style={linkButton("rgba(30,215,96,0.1)", "rgba(30,215,96,0.25)", "#1ed760")}
              >
                🎧 Listen on Spotify
              </a>
            )}
            {e.links.instagram && (
              <a
                href={e.links.instagram}
                target="_blank"
                rel="noreferrer"
                style={linkButton("rgba(225,48,108,0.1)", "rgba(225,48,108,0.25)", "#e1306c")}
              >
                📸 Artist Instagram
              </a>
            )}
          </div>
        </div>
      ))}
    </>
  );
}
