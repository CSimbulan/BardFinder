"use client";

import { useQuery } from "@apollo/client/react";
import { Check, Music, Plus, Search, Ticket, X } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/client/components/PageHeader";
import { useState, type ReactNode } from "react";
import { useToast } from "@/client/components/Toast";
import { ME_QUERY, UPCOMING_EVENTS_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { EVENT_GENRES, genreColor, isFree, showDay, showTime } from "@/lib/events";
import { addDays, torontoDay } from "@/lib/toronto-time";
import {
  headlinerPath,
  EventCardSkeleton,
  FreePill,
  isTonight,
  mainGenre,
  priceText,
  RefreshingIndicator,
  ticketLabel,
  ticketLink,
  usePullToRefresh,
  useRsvp,
  type ShowEvent,
} from "./shared";
import { GoingChips } from "./WhoIsGoing";

// Discover, the H list view (the map's LIST): search, quick filters, and sections for tonight,
// your genres, featured and free shows.

type DateFilter = "all" | "today" | "tomorrow" | "free";

const DATE_FILTERS: [DateFilter, string][] = [
  ["all", "All"],
  ["today", "Tonight"],
  ["tomorrow", "Tomorrow"],
  ["free", "Free"],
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
    <div className="page-enter" style={{ minHeight: "100vh", background: "#f2e8d3" }} {...handlers}>
      {toast}
      {refreshing && <RefreshingIndicator />}

      <PageHeader
        noBack
        title={isSearching ? "Results" : "Discover"}
        subtitle={
          loading
            ? " "
            : isSearching
              ? `${filtered.length} show${filtered.length !== 1 ? "s" : ""} found`
              : `Toronto · ${todayEvents.length} live tonight`
        }
        right={
          <Link
            href="/search"
            aria-label="Search venues, shows and artists"
            className="h-stk"
            style={SQUARE}
          >
            <Search size={22} strokeWidth={2.2} aria-hidden />
          </Link>
        }
      />

      <div style={{ padding: "16px 16px 7rem", maxWidth: 700, margin: "0 auto" }}>
        <div
          role="search"
          className="h-stk"
          style={{
            height: 48,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 12px",
            marginBottom: 12,
          }}
        >
          <Search size={18} strokeWidth={2.4} aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search gigs, bands, venues"
            aria-label="Search shows"
            type="search"
            style={{
              flex: 1,
              minWidth: 0,
              border: 0,
              background: "transparent",
              fontFamily: "inherit",
              color: "#241c2b",
              outline: "none",
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              style={{
                background: "none",
                border: 0,
                padding: 4,
                cursor: "pointer",
                color: "#241c2b",
                display: "flex",
              }}
            >
              <X size={18} strokeWidth={2.6} aria-hidden />
            </button>
          )}
        </div>

        <div
          className="no-scrollbar"
          style={{
            display: "flex",
            gap: 8,
            marginBottom: 20,
            overflowX: "auto",
            padding: "2px 0 6px",
          }}
        >
          {DATE_FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="h-chip"
              aria-pressed={dateFilter === value}
              onClick={() => setDateFilter(value)}
            >
              {label}
            </button>
          ))}
          {EVENT_GENRES.slice(0, 8).map((g) => {
            const active = activeGenre === g;
            return (
              <button
                key={g}
                type="button"
                className="h-chip"
                aria-pressed={active}
                onClick={() => setActiveGenre(active ? null : g)}
                style={{ textTransform: "capitalize" }}
              >
                {genreLabel(g)}
              </button>
            );
          })}
        </div>

        {loading ? (
          Array.from({ length: 5 }).map((_, i) => <EventCardSkeleton key={i} />)
        ) : isSearching ? (
          filtered.length === 0 ? (
            <Empty title="No shows found" text="Try a different search or filter">
              <button
                type="button"
                className="h-btn h-btn--cream"
                onClick={() => {
                  setQuery("");
                  setActiveGenre(null);
                  setDateFilter("all");
                }}
              >
                Clear filters
              </button>
            </Empty>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {filtered.map((e) => card(e))}
            </div>
          )
        ) : (
          <>
            {todayEvents.length > 0 && (
              <Section
                title="Live tonight"
                count={todayEvents.length}
                onSeeAll={() => setDateFilter("today")}
              >
                {todayEvents.slice(0, 5).map((e) => card(e, { highlight: true }))}
              </Section>
            )}
            {favGenreEvents.length > 0 && (
              <Section title="Your genres" count={favGenreEvents.length}>
                {favGenreEvents.slice(0, 4).map((e) => card(e))}
              </Section>
            )}
            {featuredEvents.length > 0 && (
              <Section title="Featured" count={featuredEvents.length}>
                {featuredEvents.map((e) => card(e, { featured: true }))}
              </Section>
            )}
            {freeEvents.length > 0 && (
              <Section
                title="Free shows"
                count={freeEvents.length}
                onSeeAll={() => setDateFilter("free")}
              >
                {freeEvents.slice(0, 4).map((e) => card(e))}
              </Section>
            )}
            {todayEvents.length === 0 && featuredEvents.length === 0 && freeEvents.length === 0 && (
              <Empty title="Quiet night in Toronto" text="Check back soon for upcoming shows!" />
            )}
          </>
        )}
      </div>
    </div>
  );
}

const SQUARE = {
  width: 48,
  height: 48,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
} as const;

function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="h-stk" style={{ textAlign: "center", padding: "2rem 1.5rem" }}>
      <Music size={40} strokeWidth={2} aria-hidden style={{ margin: "0 auto 10px" }} />
      <h3 className="h-disp" style={{ margin: "0 0 6px", fontSize: 18 }}>
        {title}
      </h3>
      <p style={{ color: "#5d5163", fontSize: 13, margin: children ? "0 0 16px" : 0 }}>{text}</p>
      {children}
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
    <section style={{ marginBottom: 26 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          margin: "0 2px 10px",
        }}
      >
        <h2 className="h-lbl" style={{ margin: 0 }}>
          {title} · {count}
        </h2>
        {onSeeAll && count > 4 && (
          <button
            type="button"
            onClick={onSeeAll}
            style={{
              background: "none",
              border: "none",
              color: "#241c2b",
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
              padding: 0,
              fontFamily: "inherit",
              textDecoration: "underline",
              textUnderlineOffset: 3,
            }}
          >
            See all
          </button>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{children}</div>
    </section>
  );
}

/** A show in the H list style: a pastel time badge, the band and venue, the price, then who's
 *  going, Going and Tickets. A show on tonight gets dancing volume bars in its badge. */
export function EventCard({
  event: e,
  today,
  onToggleGoing,
  featured,
}: {
  event: ShowEvent;
  today: string;
  onToggleGoing: (event: ShowEvent) => void;
  featured?: boolean;
  highlight?: boolean;
}) {
  const going = e.isGoing;
  const genre = mainGenre(e);
  const tickets = ticketLink(e);
  const tonight = isTonight(e, today);

  return (
    <article className="h-stk" style={{ padding: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          style={{
            width: 58,
            flexShrink: 0,
            textAlign: "center",
            fontSize: 11,
            fontWeight: 700,
            padding: "6px 0",
            background: tonight ? "#f2d184" : genreColor(genre),
            border: "2px solid #241c2b",
            borderRadius: 6,
            lineHeight: 1.25,
          }}
        >
          {tonight && (
            <span
              className="eq"
              aria-hidden
              style={{ height: 10, display: "flex", justifyContent: "center", marginBottom: 2 }}
            >
              <i />
              <i />
              <i />
            </span>
          )}
          {tonight && <span className="sr-only">Tonight </span>}
          {showTime(e.startsAt)}
          {!tonight && <span style={{ display: "block", fontSize: 9 }}>{showDay(e.startsAt)}</span>}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Link
            href={headlinerPath(e)}
            style={{
              display: "block",
              fontWeight: 700,
              fontSize: 15,
              color: "#241c2b",
              textDecoration: "none",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {e.artistName}
          </Link>
          <Link
            href={`/venue/${e.venue.id}`}
            style={{
              display: "block",
              fontSize: 12,
              color: "#5d5163",
              textDecoration: "none",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {e.venue.name}
            {genre && <span style={{ textTransform: "capitalize" }}> · {genreLabel(genre)}</span>}
          </Link>
          {(featured || going) && (
            <span style={{ display: "flex", gap: 5, marginTop: 4 }}>
              {featured && <Tag background="#f2d184">FEATURED</Tag>}
              {going && <Tag background="#a6d9b9">GOING</Tag>}
            </span>
          )}
        </div>
        {isFree(e.priceMinCents) ? (
          <FreePill />
        ) : (
          <span style={{ fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{priceText(e)}</span>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <GoingChips event={e} />
        </div>
        <button
          type="button"
          aria-pressed={going}
          onClick={() => onToggleGoing(e)}
          className="h-chip"
          style={{ height: 32, background: going ? "#a6d9b9" : "#fbf4e3" }}
        >
          {going ? (
            <Check size={14} strokeWidth={3} aria-hidden />
          ) : (
            <Plus size={14} strokeWidth={3} aria-hidden />
          )}
          Going
        </button>
        {tickets && (
          <a
            href={tickets}
            target="_blank"
            rel="noreferrer"
            className="h-chip"
            style={{ height: 32, background: "#f2d184" }}
          >
            <Ticket size={14} strokeWidth={2.6} aria-hidden />
            {ticketLabel(e)}
          </a>
        )}
      </div>
    </article>
  );
}

function Tag({ background, children }: { background: string; children: ReactNode }) {
  return (
    <span
      style={{
        background,
        border: "2px solid #241c2b",
        borderRadius: 4,
        padding: "0 5px",
        fontSize: 9,
        fontWeight: 700,
        letterSpacing: "0.06em",
      }}
    >
      {children}
    </span>
  );
}
