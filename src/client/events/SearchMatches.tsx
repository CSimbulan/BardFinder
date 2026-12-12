"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { VenueGlyph } from "@/client/components/VenueGlyph";
import { SEARCH_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { showDay } from "@/lib/events";

// Bands and venues matching what's typed in the Shows page's search box, shown above the shows
// it matches, so one box finds everything (there's no separate Search page).

const TYPING_PAUSE_MS = 250;

export function SearchMatches({
  typed,
  onBandShows,
}: {
  typed: string;
  /** The upcoming show ids of the bands found, so the page can list them too. */
  onBandShows: (ids: string[]) => void;
}) {
  const [text, setText] = useState("");
  // Search once typing pauses, not on every key.
  useEffect(() => {
    const wait = setTimeout(() => setText(typed.trim()), TYPING_PAUSE_MS);
    return () => clearTimeout(wait);
  }, [typed]);

  const { data } = useQuery(SEARCH_QUERY, {
    variables: { text, genre: null },
    skip: text.length < 2,
    fetchPolicy: "cache-and-network",
  });
  const found = text.length >= 2 ? data?.search.artists : undefined;
  const showIds = (found ?? []).flatMap((a) => a.upcomingShows.map((e) => e.id)).join(",");
  useEffect(() => onBandShows(showIds ? showIds.split(",") : []), [showIds, onBandShows]);

  if (text.length < 2 || !data) return null;
  const { artists, venues } = data.search;
  if (!artists.length && !venues.length) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 18 }}>
      {artists.length > 0 && (
        <Group title="Bands" count={artists.length}>
          {artists.map((a) => {
            const next = a.upcomingShows[0];
            return (
              <Link key={a.id} href={`/artists/${a.id}`} style={row}>
                <Dot background="#d9cff2">🎤</Dot>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{a.name}</span>
                  <span style={{ display: "block", fontSize: 12, color: "#5d5163" }}>
                    <span style={{ textTransform: "capitalize" }}>{genreLabel(a.genre)}</span>
                    {next
                      ? ` · Next: ${next.venue.name}, ${showDay(next.startsAt)}`
                      : " · No shows booked"}
                  </span>
                </span>
                {a.followedByMe && <Tag>FOLLOWING</Tag>}
              </Link>
            );
          })}
        </Group>
      )}
      {venues.length > 0 && (
        <Group title="Venues" count={venues.length}>
          {venues.map((v) => (
            <Link key={v.id} href={`/venue/${v.id}`} style={row}>
              <Dot background="#cfe3f2">
                <VenueGlyph type={v.venueType} size={20} />
              </Dot>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{v.name}</span>
                {v.address && (
                  <span style={{ display: "block", fontSize: 12, color: "#5d5163" }}>
                    {v.address}
                  </span>
                )}
              </span>
            </Link>
          ))}
        </Group>
      )}
    </div>
  );
}

const row = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "10px 12px",
  color: "#241c2b",
  textDecoration: "none",
  borderTop: "2px solid rgba(36,28,43,0.1)",
} as const;

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
        {title} · {count}
      </h2>
      <div className="h-stk" style={{ padding: 0, overflow: "hidden" }}>
        {children}
      </div>
    </section>
  );
}

function Dot({ background, children }: { background: string; children: ReactNode }) {
  return (
    <span
      aria-hidden
      style={{
        width: 38,
        height: 38,
        borderRadius: "50%",
        background,
        border: "2px solid #241c2b",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {children}
    </span>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 700,
        padding: "2px 7px",
        borderRadius: 999,
        background: "#a6d9b9",
        border: "2px solid #241c2b",
      }}
    >
      {children}
    </span>
  );
}
