"use client";

import Link from "next/link";
import type { ShowEvent } from "@/client/events/shared";
import { showDay, showTime } from "@/lib/events";
import { addDays, torontoDay } from "@/lib/toronto-time";

// The at-a-glance part of a band's page: when they play next (or that nothing's booked), a row
// of numbers, and the venues they've played most.

type VenuePlayed = { venueId: string; name: string; shows: number; lastAt: string };

/** "TONIGHT", "TOMORROW" or "FRI, DEC 12" for a show, in Toronto. */
function whenLabel(startsAt: string, today: string) {
  const day = torontoDay(new Date(startsAt));
  if (day === today) return "TONIGHT";
  if (day === addDays(today, 1)) return "TOMORROW";
  return showDay(startsAt, { comma: true }).toUpperCase();
}

export function ArtistInfo({
  next,
  upcomingCount,
  pastShowCount,
  followerCount,
  venuesPlayed,
  today,
}: {
  next: ShowEvent | undefined;
  upcomingCount: number;
  pastShowCount: number;
  followerCount: number;
  venuesPlayed: VenuePlayed[];
  today: string;
}) {
  const soon = next && whenLabel(next.startsAt, today);
  return (
    <>
      {next ? (
        <Link
          href={`/event/${next.id}`}
          className="h-stk"
          style={{
            display: "block",
            padding: "14px 16px",
            marginBottom: 14,
            background: soon === "TONIGHT" ? "#f2d184" : "#cfe3f2",
            color: "#241c2b",
            textDecoration: "none",
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em" }}>
            {soon === "TONIGHT" ? "PLAYING TONIGHT" : `NEXT SHOW · ${soon}`}
          </span>
          <span style={{ display: "block", fontSize: 18, fontWeight: 700, margin: "4px 0 2px" }}>
            {next.venue.name}
          </span>
          <span style={{ fontSize: 13 }}>
            {next.title} · {showTime(next.startsAt)}
          </span>
        </Link>
      ) : (
        <div
          className="h-stk"
          style={{ padding: "12px 16px", marginBottom: 14, background: "#ece6dc", fontSize: 13 }}
        >
          <strong>No shows booked right now.</strong> Follow to hear when they play next.
        </div>
      )}

      <div
        role="list"
        aria-label="Band stats"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 10,
          marginBottom: 14,
        }}
      >
        {[
          ["Coming up", upcomingCount, "#d9cff2"],
          ["Shows played", pastShowCount, "#a6d9b9"],
          [followerCount === 1 ? "Follower" : "Followers", followerCount, "#f5cdd9"],
        ].map(([label, n, bg]) => (
          <div
            key={label as string}
            role="listitem"
            className="h-stk"
            style={{ padding: "10px 6px", textAlign: "center", background: bg as string }}
          >
            <span style={{ display: "block", fontSize: 22, fontWeight: 700 }}>{n}</span>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em" }}>
              {(label as string).toUpperCase()}
            </span>
          </div>
        ))}
      </div>

      {venuesPlayed.length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <h2 className="h-lbl" style={{ margin: "0 2px 10px" }}>
            Played at
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {venuesPlayed.map((v) => (
              <Link
                key={v.venueId}
                href={`/venue/${v.venueId}`}
                className="h-chip"
                title={`Last played ${showDay(v.lastAt, { comma: true })}`}
                style={{ background: "#fbf4e3" }}
              >
                {v.name}
                {v.shows > 1 && <span style={{ opacity: 0.7 }}> ×{v.shows}</span>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
