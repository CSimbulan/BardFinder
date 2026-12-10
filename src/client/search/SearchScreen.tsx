"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { EventCard } from "@/client/events/DiscoverScreen";
import { EventCardSkeleton, useRsvp } from "@/client/events/shared";
import { SEARCH_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { EVENT_GENRES, genreColor } from "@/lib/events";
import {
  SEARCH_ARTISTS_MAX,
  SEARCH_EVENTS_MAX,
  SEARCH_TEXT_MAX,
  SEARCH_VENUES_MAX,
} from "@/lib/search";
import { torontoDay } from "@/lib/toronto-time";
import { venueIcon } from "@/lib/venues";

// Search, carried over from the old app's Search page (which read sample data and wasn't linked
// from anywhere): one search across venues, upcoming shows and artist profiles, with the genre
// shortcuts. Opened from the 🔍 buttons on the map and Discover, and the More menu.

type Filter = "all" | "venues" | "shows" | "artists";
const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["venues", "Venues"],
  ["shows", "Shows"],
  ["artists", "Artists"],
];

/** Waits this long after typing stops before searching. */
const TYPING_PAUSE_MS = 250;

const sectionTitle: CSSProperties = {
  color: "rgba(255,255,255,0.5)",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  margin: "0 0 10px",
};

const resultRow: CSSProperties = {
  background: "rgba(10,10,30,0.85)",
  border: "1px solid rgba(34,211,238,0.15)",
  borderRadius: "1rem",
  padding: "12px 14px",
  marginBottom: 8,
  display: "flex",
  alignItems: "center",
  gap: 12,
  textDecoration: "none",
};

const pill = (on: boolean): CSSProperties => ({
  borderRadius: 999,
  padding: "6px 14px",
  fontSize: "12px",
  fontWeight: 700,
  border: "1px solid",
  cursor: "pointer",
  whiteSpace: "nowrap",
  background: on ? "#0e7490" : "rgba(10,10,30,0.7)",
  color: on ? "white" : "rgba(255,255,255,0.65)",
  borderColor: on ? "#22d3ee" : "rgba(255,255,255,0.15)",
});

function Section({
  id,
  title,
  count,
  max,
  children,
}: {
  id: string;
  title: string;
  count: number;
  max: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} style={{ marginBottom: 22 }}>
      <h2 id={id} style={sectionTitle}>
        {title} ({count})
      </h2>
      {children}
      {count >= max && (
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "12px", margin: "4px 0 0" }}>
          Showing the first {max}. Add more words to narrow it down.
        </p>
      )}
    </section>
  );
}

function Initial({ children, background }: { children: ReactNode; background: string }) {
  return (
    <div
      aria-hidden
      style={{
        width: 40,
        height: 40,
        borderRadius: "50%",
        background,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "1.2rem",
        flexShrink: 0,
      }}
    >
      {children}
    </div>
  );
}

export function SearchScreen() {
  const [typed, setTyped] = useState("");
  const [text, setText] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const today = torontoDay();

  // Search once typing pauses, not on every key.
  useEffect(() => {
    const wait = setTimeout(() => setText(typed.trim()), TYPING_PAUSE_MS);
    return () => clearTimeout(wait);
  }, [typed]);

  const searching = text.length >= 2 || genre !== null;
  const { data, loading, error } = useQuery(SEARCH_QUERY, {
    variables: { text: text.length >= 2 ? text : null, genre },
    skip: !searching,
    fetchPolicy: "cache-and-network",
  });
  const results = searching ? data?.search : undefined;
  const venues = results?.venues ?? [];
  const events = results?.events ?? [];
  const artists = results?.artists ?? [];
  const showVenues = (filter === "all" || filter === "venues") && venues.length > 0;
  const showEvents = (filter === "all" || filter === "shows") && events.length > 0;
  const showArtists = (filter === "all" || filter === "artists") && artists.length > 0;
  const nothing = results && !showVenues && !showEvents && !showArtists;

  return (
    <>
      <PageHeader title="🔍 Search" subtitle="Venues, shows and artists" />
      <div
        className="page-enter"
        style={{ padding: "1rem 1rem 6rem", maxWidth: 700, margin: "0 auto" }}
      >
        {toast}

        {/* Search box */}
        <div style={{ position: "relative", marginBottom: 14 }}>
          <span
            aria-hidden
            style={{
              position: "absolute",
              left: 14,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: "1.1rem",
              pointerEvents: "none",
            }}
          >
            🔍
          </span>
          <input
            type="search"
            // The page is for searching: start typing straight away.
            autoFocus
            aria-label="Search venues, shows and artists"
            value={typed}
            maxLength={SEARCH_TEXT_MAX}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search artists, venues, shows..."
            autoComplete="off"
            style={{
              width: "100%",
              padding: "13px 14px 13px 42px",
              borderRadius: "1rem",
              border: "1px solid rgba(34,211,238,0.3)",
              background: "#1e293b",
              color: "white",
              colorScheme: "dark",
              fontSize: "15px",
              outline: "none",
              boxSizing: "border-box",
              boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
            }}
          />
        </div>

        {/* What to show */}
        <div
          role="group"
          aria-label="Show results for"
          className="no-scrollbar"
          style={{ display: "flex", gap: 8, marginBottom: 16, overflowX: "auto" }}
        >
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              style={pill(filter === value)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Genre: shortcuts before searching, and the chosen one after */}
        {genre ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
            <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "12px" }}>Genre:</span>
            <button
              type="button"
              onClick={() => setGenre(null)}
              aria-label={`Remove the ${genreLabel(genre)} genre`}
              style={{
                ...pill(true),
                background: genreColor(genre),
                borderColor: genreColor(genre),
                textTransform: "capitalize",
              }}
            >
              {genreLabel(genre)} ✕
            </button>
          </div>
        ) : (
          !searching && (
            <section aria-labelledby="genre-title" style={{ marginBottom: 24 }}>
              <h2 id="genre-title" style={sectionTitle}>
                BROWSE BY GENRE
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {EVENT_GENRES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenre(g)}
                    style={{ ...pill(false), textTransform: "capitalize" }}
                  >
                    {genreLabel(g)}
                  </button>
                ))}
              </div>
            </section>
          )
        )}

        {searching && !results && loading && (
          <div aria-busy="true">
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        )}
        {error && !results && (
          <p role="alert" style={{ color: "#fca5a5", fontSize: "13px" }}>
            Search isn&apos;t working right now. Try again in a moment.
          </p>
        )}

        {nothing && (
          <div
            style={{ textAlign: "center", padding: "3rem 1rem", color: "rgba(255,255,255,0.5)" }}
          >
            <div aria-hidden style={{ fontSize: "3rem", marginBottom: 8 }}>
              🎵
            </div>
            <p style={{ fontWeight: 700, margin: "0 0 4px" }}>
              {text.length >= 2 ? `No results for “${text}”` : "Nothing found"}
            </p>
            <p style={{ fontSize: "13px", margin: 0 }}>Try a different word or genre</p>
          </div>
        )}

        {showVenues && (
          <Section id="venues-title" title="VENUES" count={venues.length} max={SEARCH_VENUES_MAX}>
            {venues.map((v) => (
              <Link key={v.id} href={`/venue/${v.id}`} style={resultRow}>
                <Initial background="linear-gradient(135deg,#8b5cf6,#ec4899)">
                  {venueIcon(v.venueType)}
                </Initial>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{ color: "white", fontWeight: 700, margin: "0 0 2px", fontSize: "14px" }}
                  >
                    {v.name}
                  </p>
                  <p
                    style={{
                      color: "rgba(255,255,255,0.55)",
                      margin: 0,
                      fontSize: "12px",
                      textTransform: "capitalize",
                    }}
                  >
                    {v.venueType.replace(/_/g, " ")}
                    {v.address ? ` · ${v.address}` : ""}
                  </p>
                </div>
                <span aria-hidden style={{ color: "#22d3ee", fontSize: "14px" }}>
                  →
                </span>
              </Link>
            ))}
          </Section>
        )}

        {showEvents && (
          <Section id="shows-title" title="SHOWS" count={events.length} max={SEARCH_EVENTS_MAX}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {events.map((e) => (
                <EventCard key={e.id} event={e} today={today} onToggleGoing={toggleRsvp} />
              ))}
            </div>
          </Section>
        )}

        {showArtists && (
          <Section
            id="artists-title"
            title="ARTISTS"
            count={artists.length}
            max={SEARCH_ARTISTS_MAX}
          >
            {artists.map((a) => (
              <Link key={a.id} href={`/artists/${a.id}`} style={resultRow}>
                <Initial background="linear-gradient(135deg,#a855f7,#ec4899)">🎤</Initial>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{ color: "white", fontWeight: 700, margin: "0 0 2px", fontSize: "14px" }}
                  >
                    {a.name}
                  </p>
                  <p
                    style={{
                      color: "rgba(255,255,255,0.55)",
                      margin: 0,
                      fontSize: "12px",
                      textTransform: "capitalize",
                    }}
                  >
                    {genreLabel(a.genre)}
                  </p>
                </div>
                <span aria-hidden style={{ color: "#22d3ee", fontSize: "14px" }}>
                  →
                </span>
              </Link>
            ))}
          </Section>
        )}
      </div>
    </>
  );
}
