"use client";

import { BandHeader, headerSticker } from "@/client/components/BandHeader";
import { useQuery } from "@apollo/client/react";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { PLAYER_STATS_QUERY, STAT_SHEET_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { genreColor } from "@/lib/events";

// The Stat Sheet (H · HStats): four tiles, the favourite genre as a cassette, the genres you go
// to, and gigs per month. Everything comes from your check-ins. With `playerId`, a friend's
// (admins: anyone's) sheet, read-only.

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function StatSheetScreen({ playerId }: { playerId?: string } = {}) {
  const mine = useQuery(STAT_SHEET_QUERY, {
    fetchPolicy: "cache-and-network",
    skip: Boolean(playerId),
  });
  const theirs = useQuery(PLAYER_STATS_QUERY, {
    variables: { id: playerId ?? "" },
    fetchPolicy: "cache-and-network",
    skip: !playerId,
  });
  const loading = playerId ? theirs.loading : mine.loading;
  const s = playerId ? theirs.data?.player?.stats : mine.data?.me?.profile?.stats;
  const name = theirs.data?.player?.playerName;
  const you = playerId ? (name ?? "They") : "You";
  const missing = Boolean(playerId) && !theirs.loading && !s;
  const since = s?.since
    ? `SINCE ${MONTHS[Number(s.since.slice(5, 7)) - 1]} ${s.since.slice(0, 4)}`
    : "NO GIGS YET";
  const top = s?.genres[0];
  const genres = s?.genres.slice(0, 5) ?? [];
  const maxGenre = Math.max(1, ...genres.map((g) => g.count));
  const months = s?.months ?? [];
  const maxMonth = Math.max(1, ...months.map((m) => m.count));
  const busiest = months.reduce(
    (best, m, i) => (m.count > (months[best]?.count ?? 0) ? i : best),
    -1,
  );

  const tiles: [number, string, string][] = [
    [s?.gigs ?? 0, "GIGS", "#fbf4e3"],
    [s?.venues ?? 0, "VENUES", "#a6d9b9"],
    [s?.genres.length ?? 0, "GENRES", "#9cc6e6"],
    [s?.hours ?? 0, "HOURS", "#b9a6e3"],
  ];

  return (
    <div
      className="page-enter"
      style={{ minHeight: "100vh", background: "#f2e8d3", paddingBottom: "7rem" }}
    >
      <BandHeader
        title={playerId && name ? name : "Stat Sheet"}
        subtitle={loading && !s ? " " : playerId ? `STATS · ${since}` : since}
        background="#f2d184"
        back={
          playerId
            ? { label: `Back to ${name ?? "their profile"}`, href: `/friends/${playerId}` }
            : { label: "Back to My Bard", href: "/profile" }
        }
        right={
          playerId ? undefined : (
            <Link
              href="/achievements"
              aria-label="Trophy Room"
              className="h-stk"
              style={headerSticker}
            >
              <Trophy size={24} strokeWidth={2.4} aria-hidden />
            </Link>
          )
        }
      />

      <div style={{ maxWidth: 520, margin: "0 auto", padding: "16px 16px 0" }}>
        {missing && (
          <p style={{ fontWeight: 700 }}>
            You can only see your friends&apos; stat sheets.{" "}
            <Link href="/friends">Back to Friends</Link>
          </p>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
          {tiles.map(([value, label, bg]) => (
            <div
              key={label}
              className="h-stk"
              style={{
                height: 74,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: bg,
              }}
            >
              <span className="h-disp" style={{ fontSize: 24, lineHeight: 1 }}>
                {value}
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, marginTop: 4 }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Favourite genre, as a cassette */}
        <section
          className="h-stk"
          style={{
            marginTop: 16,
            padding: "12px 14px",
            background: "#eea6bd",
            display: "flex",
            gap: 14,
            alignItems: "center",
          }}
        >
          <Cassette />
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <span className="h-lbl" style={{ color: "#241c2b" }}>
              Favourite genre
            </span>
            <span
              className="h-disp"
              style={{ fontSize: 22, lineHeight: 1.05, textTransform: "capitalize" }}
            >
              {top ? genreLabel(top.genre) : "Not yet"}
            </span>
            <span style={{ fontSize: 13 }}>
              {top
                ? `${top.count} of ${playerId ? "their" : "your"} ${s?.gigs} gig${s?.gigs === 1 ? "" : "s"}`
                : playerId
                  ? "No check-ins yet"
                  : "Check in at a show to start"}
            </span>
          </div>
        </section>

        <h2 className="h-lbl" style={{ margin: "22px 2px 10px" }}>
          Genres {you === "You" ? "you go" : "they go"} to
        </h2>
        {genres.length === 0 ? (
          <p style={{ fontSize: 14, color: "#5d5163", margin: 0 }}>Nothing yet.</p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: 9,
            }}
          >
            {genres.map((g) => (
              <li key={g.genre} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{ width: 100, fontSize: 13, fontWeight: 700, textTransform: "capitalize" }}
                >
                  {genreLabel(g.genre)}
                </span>
                <span
                  aria-hidden
                  style={{
                    flex: 1,
                    height: 18,
                    border: "2.5px solid #241c2b",
                    borderRadius: "4px 7px 5px 6px",
                    background: "#fbf4e3",
                    overflow: "hidden",
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      width: `${(g.count / maxGenre) * 100}%`,
                      height: "100%",
                      background: genreColor(g.genre),
                      borderRight: "2.5px solid #241c2b",
                    }}
                  />
                </span>
                <span style={{ width: 26, textAlign: "right", fontSize: 13, fontWeight: 700 }}>
                  {g.count}
                </span>
              </li>
            ))}
          </ul>
        )}

        <h2 className="h-lbl" style={{ margin: "22px 2px 10px" }}>
          Gigs per month
        </h2>
        <div
          className="h-stk"
          role="img"
          aria-label={`Gigs per month: ${months.map((m) => `${m.month} ${m.count}`).join(", ")}`}
          style={{
            height: 136,
            padding: "10px 12px 8px",
            display: "flex",
            alignItems: "flex-end",
            gap: 8,
          }}
        >
          {months.map((m, i) => (
            <div
              key={`${m.month}${i}`}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
              }}
            >
              <span
                style={{
                  width: "100%",
                  height: Math.max(4, Math.round((m.count / maxMonth) * 82)),
                  background: i === busiest && m.count > 0 ? "#c8714f" : "#f2d184",
                  border: "2px solid #241c2b",
                  borderRadius: "3px 3px 0 0",
                }}
              />
              <span style={{ fontSize: 10, fontWeight: 700 }}>{m.month}</span>
            </div>
          ))}
        </div>

        {!playerId && (
          <Link
            href="/achievements"
            className="h-btn h-btn--cream"
            style={{ marginTop: 20, width: "100%" }}
          >
            <Trophy size={18} strokeWidth={2.4} aria-hidden /> Trophy Room
          </Link>
        )}
      </div>
    </div>
  );
}

function Cassette() {
  return (
    <div
      aria-hidden
      style={{
        width: 130,
        height: 82,
        flex: "none",
        border: "2.5px solid #241c2b",
        borderRadius: 8,
        background: "#fbf4e3",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 10,
          right: 10,
          top: 8,
          height: 16,
          background: "#b9a6e3",
          border: "2px solid #241c2b",
          borderRadius: 2,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 22,
          right: 22,
          top: 32,
          height: 26,
          border: "2px solid #241c2b",
          borderRadius: 14,
          background: "#3a3043",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 6px",
        }}
      >
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            background: "#fbf4e3",
            border: "2px solid #241c2b",
          }}
        />
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            background: "#fbf4e3",
            border: "2px solid #241c2b",
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          left: 30,
          right: 30,
          bottom: -2,
          height: 12,
          border: "2px solid #241c2b",
          borderBottom: 0,
          borderRadius: "6px 6px 0 0",
          background: "#fbf4e3",
        }}
      />
    </div>
  );
}
