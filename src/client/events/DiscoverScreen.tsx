"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useToast } from "@/client/components/Toast";
import { ME_QUERY, UPCOMING_EVENTS_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { EVENT_GENRES, genreColor, showDay, showTime } from "@/lib/events";
import { addDays, torontoDay } from "@/lib/toronto-time";
import {
  artistPath,
  EventCardSkeleton,
  isTonight,
  mainGenre,
  priceColor,
  priceText,
  RefreshingIndicator,
  ticketLabel,
  ticketLink,
  usePullToRefresh,
  useRsvp,
  type ShowEvent,
} from "./shared";
import { GoingChips } from "./WhoIsGoing";

// Discover, ported from the old app's Discover page: search, quick filters, and sections for
// tonight, your genres, featured and free shows. The first-visit tour is left out until the
// features it describes (check-ins, quests, buskers) are back.

type DateFilter = "all" | "today" | "tomorrow" | "free";

const DATE_FILTERS: [DateFilter, string][] = [
  ["all", "All"],
  ["today", "Tonight 🔥"],
  ["tomorrow", "Tomorrow"],
  ["free", "Free 🆓"],
];

export function DiscoverScreen() {
  const { data, loading, refetch } = useQuery(UPCOMING_EVENTS_QUERY);
  const { data: meData } = useQuery(ME_QUERY);
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const [query, setQuery] = useState("");
  const [activeGenre, setActiveGenre] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const { refreshing, handlers } = usePullToRefresh(() => refetch());

  const events = data?.upcomingEvents ?? [];
  const today = torontoDay();
  const tomorrow = addDays(today, 1);
  const q = query.toLowerCase().trim();

  const filtered = events.filter((e) => {
    const matchesQuery =
      !q ||
      e.artistName.toLowerCase().includes(q) ||
      e.title.toLowerCase().includes(q) ||
      e.genres.some((g) => g.includes(q)) ||
      e.venue.name.toLowerCase().includes(q);
    const matchesGenre = !activeGenre || e.genres.includes(activeGenre);
    const matchesDate =
      dateFilter === "all"
        ? true
        : dateFilter === "today"
          ? isTonight(e, today)
          : dateFilter === "tomorrow"
            ? isTonight(e, tomorrow)
            : e.priceMinCents === 0;
    return matchesQuery && matchesGenre && matchesDate;
  });

  const favoriteGenres = meData?.me?.profile?.favoriteGenres ?? [];
  const isSearching = q.length > 0 || activeGenre !== null || dateFilter !== "all";
  const todayEvents = events.filter((e) => isTonight(e, today));
  const featuredEvents = events.filter((e) => e.isFeatured);
  const freeEvents = events.filter((e) => e.priceMinCents === 0);
  const favGenreEvents =
    favoriteGenres.length > 0
      ? events.filter((e) => e.genres.some((g) => favoriteGenres.includes(g)))
      : [];

  const card = (e: ShowEvent, options: { featured?: boolean; highlight?: boolean } = {}) => (
    <EventCard key={e.id} event={e} today={today} onToggleGoing={toggleRsvp} {...options} />
  );

  return (
    <div
      className="page-enter"
      style={{ padding: "1rem 1rem 6rem", maxWidth: 700, margin: "0 auto" }}
      {...handlers}
    >
      {toast}
      {refreshing && <RefreshingIndicator />}

      {/* Header */}
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "1.9rem",
              margin: "0 0 2px",
            }}
          >
            {isSearching ? "🔍 Results" : "🎵 Discover"}
          </h1>
          <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "13px", margin: 0 }}>
            {loading
              ? " "
              : isSearching
                ? `${filtered.length} show${filtered.length !== 1 ? "s" : ""} found`
                : `${todayEvents.length} live tonight in Toronto`}
          </p>
        </div>
        <Link
          href="/search"
          aria-label="Search venues, shows and artists"
          title="Search Everything"
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(15,15,40,0.9)",
            border: "2px solid rgba(34,211,238,0.35)",
            boxShadow: "0 4px 16px rgba(34,211,238,0.2)",
            fontSize: "1.1rem",
            textDecoration: "none",
          }}
        >
          🔍
        </Link>
      </div>

      {/* Search bar */}
      <div style={{ position: "relative", marginBottom: 12 }}>
        <span
          aria-hidden
          style={{
            position: "absolute",
            left: 14,
            top: "50%",
            transform: "translateY(-50%)",
            fontSize: "1rem",
            pointerEvents: "none",
            opacity: 0.5,
          }}
        >
          🔍
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Artists, venues, genres..."
          aria-label="Search shows"
          type="search"
          style={{
            width: "100%",
            padding: "13px 40px 13px 42px",
            borderRadius: "1rem",
            border: query ? "1px solid rgba(34,211,238,0.5)" : "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.06)",
            color: "white",
            colorScheme: "dark",
            fontSize: "15px",
            outline: "none",
            boxSizing: "border-box",
            transition: "border-color 0.2s",
          }}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            style={{
              position: "absolute",
              right: 12,
              top: "50%",
              transform: "translateY(-50%)",
              background: "rgba(255,255,255,0.1)",
              border: "none",
              borderRadius: "50%",
              width: 24,
              height: 24,
              color: "white",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.75rem",
            }}
          >
            ✕
          </button>
        )}
      </div>

      {/* Filter pills row */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 16, overflowX: "auto", paddingBottom: 4 }}
        className="no-scrollbar"
      >
        {DATE_FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={dateFilter === value}
            onClick={() => setDateFilter(value)}
            style={{
              borderRadius: 999,
              padding: "6px 14px",
              fontSize: "12px",
              fontWeight: 700,
              border: "1px solid",
              cursor: "pointer",
              whiteSpace: "nowrap",
              flexShrink: 0,
              background:
                dateFilter === value
                  ? "linear-gradient(135deg,#22d3ee,#3b82f6)"
                  : "rgba(10,10,30,0.8)",
              color: dateFilter === value ? "white" : "rgba(255,255,255,0.5)",
              borderColor: dateFilter === value ? "#22d3ee" : "rgba(255,255,255,0.1)",
              boxShadow: dateFilter === value ? "0 4px 12px rgba(34,211,238,0.25)" : "none",
              transition: "all 0.2s",
            }}
          >
            {label}
          </button>
        ))}
        <div
          style={{
            width: 1,
            background: "rgba(255,255,255,0.08)",
            flexShrink: 0,
            margin: "4px 0",
          }}
        />
        {EVENT_GENRES.slice(0, 8).map((g) => {
          const color = genreColor(g);
          const active = activeGenre === g;
          return (
            <button
              key={g}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveGenre(active ? null : g)}
              style={{
                borderRadius: 999,
                padding: "6px 14px",
                fontSize: "12px",
                fontWeight: 700,
                border: "1px solid",
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0,
                background: active ? `${color}25` : "rgba(10,10,30,0.8)",
                color: active ? color : "rgba(255,255,255,0.5)",
                borderColor: active ? color : "rgba(255,255,255,0.1)",
                boxShadow: active ? `0 4px 12px ${color}30` : "none",
                textTransform: "capitalize",
                transition: "all 0.2s",
              }}
            >
              {genreLabel(g)}
            </button>
          );
        })}
      </div>

      {/* Loading skeletons */}
      {loading ? (
        Array.from({ length: 5 }).map((_, i) => <EventCardSkeleton key={i} />)
      ) : isSearching ? (
        filtered.length === 0 ? (
          /* Empty search state */
          <div style={{ textAlign: "center", padding: "4rem 2rem" }}>
            <div style={{ fontSize: "3.5rem", marginBottom: 12 }}>🎵</div>
            <h3
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 800,
                color: "white",
                margin: "0 0 6px",
              }}
            >
              No shows found
            </h3>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px", marginBottom: 20 }}>
              Try a different search or filter
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveGenre(null);
                setDateFilter("all");
              }}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 999,
                padding: "9px 20px",
                color: "rgba(255,255,255,0.7)",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((e) => card(e))}
          </div>
        )
      ) : (
        <>
          {/* Live tonight: hero section */}
          {todayEvents.length > 0 && (
            <Section
              title="🔥 Live Tonight"
              count={todayEvents.length}
              onSeeAll={() => setDateFilter("today")}
            >
              {todayEvents.slice(0, 5).map((e) => card(e, { highlight: true }))}
            </Section>
          )}

          {/* Based on your taste */}
          {favGenreEvents.length > 0 && (
            <Section title="🎸 Based on Your Taste" count={favGenreEvents.length}>
              {favGenreEvents.slice(0, 4).map((e) => card(e))}
            </Section>
          )}

          {/* Featured */}
          {featuredEvents.length > 0 && (
            <Section title="⭐ Featured Shows" count={featuredEvents.length}>
              {featuredEvents.map((e) => card(e, { featured: true }))}
            </Section>
          )}

          {/* Free shows */}
          {freeEvents.length > 0 && (
            <Section
              title="🆓 Free Shows"
              count={freeEvents.length}
              onSeeAll={() => setDateFilter("free")}
            >
              {freeEvents.slice(0, 4).map((e) => card(e))}
            </Section>
          )}

          {/* Empty state if nothing at all */}
          {todayEvents.length === 0 && featuredEvents.length === 0 && freeEvents.length === 0 && (
            <div style={{ textAlign: "center", padding: "4rem 2rem" }}>
              <div style={{ fontSize: "3.5rem", marginBottom: 12 }}>🎸</div>
              <h3
                style={{
                  fontFamily: "Poppins,sans-serif",
                  fontWeight: 800,
                  color: "white",
                  margin: "0 0 6px",
                }}
              >
                Quiet night in Toronto
              </h3>
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px" }}>
                Check back soon for upcoming shows!
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Section({
  title,
  count,
  children,
  onSeeAll,
}: {
  title: string;
  count: number;
  children: ReactNode;
  onSeeAll?: () => void;
}) {
  return (
    <section style={{ marginBottom: 28 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <h2
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 800,
            color: "rgba(255,255,255,0.7)",
            fontSize: "14px",
            margin: 0,
            letterSpacing: "0.02em",
          }}
        >
          {title} <span style={{ color: "rgba(255,255,255,0.3)", fontWeight: 600 }}>({count})</span>
        </h2>
        {onSeeAll && count > 4 && (
          <button
            type="button"
            onClick={onSeeAll}
            style={{
              background: "none",
              border: "none",
              color: "#22d3ee",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
              padding: 0,
            }}
          >
            See all →
          </button>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{children}</div>
    </section>
  );
}

export function EventCard({
  event: e,
  today,
  onToggleGoing,
  featured,
  highlight,
}: {
  event: ShowEvent;
  today: string;
  onToggleGoing: (event: ShowEvent) => void;
  featured?: boolean;
  highlight?: boolean;
}) {
  const going = e.isGoing;
  const genre = mainGenre(e);
  const color = genreColor(genre);
  const tickets = ticketLink(e);

  return (
    <article
      style={{
        background: "rgba(10,10,30,0.85)",
        border: `1px solid ${going ? "rgba(34,197,94,0.3)" : featured ? "rgba(251,191,36,0.3)" : highlight ? "rgba(34,211,238,0.2)" : "rgba(255,255,255,0.07)"}`,
        borderRadius: "1.25rem",
        padding: "1rem",
        boxShadow: going
          ? "0 4px 20px rgba(34,197,94,0.1)"
          : featured
            ? "0 4px 20px rgba(251,191,36,0.08)"
            : "none",
        transition: "all 0.2s",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Genre color accent bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          background: `linear-gradient(90deg,${color},transparent)`,
          opacity: 0.6,
        }}
      />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 10,
        }}
      >
        {/* Left: info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Badges */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 5 }}>
            {isTonight(e, today) && (
              <span
                style={{
                  background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
                  borderRadius: 999,
                  padding: "2px 8px",
                  fontSize: "9px",
                  fontWeight: 800,
                  color: "white",
                  letterSpacing: "0.05em",
                }}
              >
                TONIGHT
              </span>
            )}
            {featured && (
              <span
                style={{
                  background: "rgba(251,191,36,0.15)",
                  border: "1px solid rgba(251,191,36,0.35)",
                  borderRadius: 999,
                  padding: "2px 8px",
                  fontSize: "9px",
                  fontWeight: 800,
                  color: "#fbbf24",
                }}
              >
                FEATURED
              </span>
            )}
            {going && (
              <span
                style={{
                  background: "rgba(34,197,94,0.15)",
                  border: "1px solid rgba(34,197,94,0.35)",
                  borderRadius: 999,
                  padding: "2px 8px",
                  fontSize: "9px",
                  fontWeight: 800,
                  color: "#86efac",
                }}
              >
                ✓ GOING
              </span>
            )}
          </div>

          {/* Artist name */}
          <Link
            href={artistPath(e.artistName)}
            style={{ textDecoration: "none", display: "block" }}
          >
            <h3
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 800,
                color: "white",
                fontSize: "1rem",
                margin: "0 0 3px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {e.artistName}
            </h3>
          </Link>

          {/* Venue */}
          <Link href={`/venue/${e.venue.id}`} style={{ textDecoration: "none" }}>
            <p
              style={{
                color: "#22d3ee",
                fontSize: "12px",
                margin: "0 0 3px",
                fontWeight: 600,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              📍 {e.venue.name}
            </p>
          </Link>

          {/* Date + genre */}
          <p
            style={{
              color: "rgba(255,255,255,0.3)",
              fontSize: "11px",
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
            }}
          >
            <span>{showDay(e.startsAt)}</span>
            <span>·</span>
            <span>{showTime(e.startsAt)}</span>
            {genre && (
              <>
                <span>·</span>
                <span style={{ color, fontWeight: 600, textTransform: "capitalize" }}>
                  {genreLabel(genre)}
                </span>
              </>
            )}
          </p>
        </div>

        {/* Right: price */}
        <p
          style={{
            color: priceColor(e),
            fontWeight: 800,
            fontSize: "0.95rem",
            margin: 0,
            flexShrink: 0,
          }}
        >
          {priceText(e)}
        </p>
      </div>

      {/* Who's going (friends, then everyone), beside the going button */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginTop: 10,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <GoingChips event={e} />
        </div>
        <div style={{ flexShrink: 0 }}>
          <button
            type="button"
            aria-pressed={going}
            onClick={() => onToggleGoing(e)}
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              fontWeight: 700,
              fontSize: "11px",
              border: "1px solid",
              cursor: "pointer",
              transition: "all 0.2s",
              background: going ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.06)",
              color: going ? "#86efac" : "rgba(255,255,255,0.5)",
              borderColor: going ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.1)",
              transform: going ? "scale(1.05)" : "scale(1)",
            }}
          >
            {going ? "✓ Going" : "+ Going"}
          </button>
        </div>
      </div>

      {/* Tickets button */}
      {tickets && (
        <a
          href={tickets}
          target="_blank"
          rel="noreferrer"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            marginTop: 10,
            padding: "8px",
            background: "rgba(251,191,36,0.08)",
            border: "1px solid rgba(251,191,36,0.2)",
            borderRadius: "0.75rem",
            color: "#fbbf24",
            fontWeight: 700,
            fontSize: "12px",
            textDecoration: "none",
            transition: "all 0.2s",
          }}
        >
          🎟️ {ticketLabel(e)}
        </a>
      )}
    </article>
  );
}
