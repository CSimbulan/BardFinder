"use client";

import { useQuery } from "@apollo/client/react";
import { StoreLink } from "@/client/components/StoreLink";
import { Check, ChevronRight, Heart, Mic, Music, Plus, Search, Ticket, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useToast } from "@/client/components/Toast";
import { ME_QUERY, UPCOMING_EVENTS_QUERY } from "@/client/operations";
import { MyEventsScreen } from "./MyEventsScreen";
import { SearchMatches } from "./SearchMatches";
import { LinkJump, RecentSearches, ScanButton, SearchTip } from "./SearchExtras";
import { genreLabel } from "@/lib/character";
import { EVENT_GENRES, genreColor, isFree, showDay, showIsOn, showTime } from "@/lib/events";
import { isThisWeekend } from "@/lib/show-when";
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

type DateFilter = "all" | "today" | "tomorrow" | "weekend" | "free";

const DATE_FILTERS: [DateFilter, string][] = [
  ["all", "All"],
  ["today", "Tonight"],
  ["tomorrow", "Tomorrow"],
  ["weekend", "This weekend"],
  ["free", "Free"],
];

/**
 * The Shows page, and the app's one search: typing finds shows here, and bands and venues above
 * them (SearchMatches). `startQuery` and `focus` come from links that open it to search.
 */
/** What the search box suggests, a new one every few seconds while it's empty. */
const SEARCH_HINTS = [
  "Search gigs, bands, venues",
  "Try a band's name",
  "Try a venue's name",
  "Try a street, like Queen",
  "Try a show's title",
];
const HINT_MS = 3500;

function useSearchHint(rotating: boolean) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setI((n) => (n + 1) % SEARCH_HINTS.length), HINT_MS);
    return () => window.clearInterval(timer);
  }, [rotating]);
  return SEARCH_HINTS[i]!;
}

export function DiscoverScreen({
  startQuery = "",
  focus = false,
  startView = "all",
}: { startQuery?: string; focus?: boolean; startView?: View } = {}) {
  // All shows, or the player's own (going, put on, been to).
  const [view, setView] = useState<View>(startView);
  const pick = (next: View) => {
    setView(next);
    window.history.replaceState(null, "", next === "mine" ? "/discover?view=mine" : "/discover");
  };
  const { data, loading, refetch } = useQuery(UPCOMING_EVENTS_QUERY);
  const { data: meData } = useQuery(ME_QUERY);
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const [query, setQuery] = useState(startQuery);
  const hint = useSearchHint(!query);
  // Shows by bands whose name matches the search, from SearchMatches.
  const [bandShowIds, setBandShowIds] = useState<string[]>([]);
  const [activeGenre, setActiveGenre] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [genresOpen, setGenresOpen] = useState(false);
  const { refreshing, handlers } = usePullToRefresh(() => refetch());

  const events = data?.upcomingEvents ?? [];
  const today = torontoDay();
  const tomorrow = addDays(today, 1);
  const q = query.toLowerCase().trim();

  const filtered = events.filter((e) => {
    const matchesQuery =
      !q ||
      bandShowIds.includes(e.id) ||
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
            : dateFilter === "weekend"
              ? isThisWeekend(e.startsAt, today)
              : e.priceMinCents === 0;
    return matchesQuery && matchesGenre && matchesDate;
  });

  const favoriteGenres = meData?.me?.profile?.favoriteGenres ?? [];
  const isSearching = q.length > 0 || activeGenre !== null || dateFilter !== "all";
  const todayEvents = events.filter((e) => isTonight(e, today));
  const featuredEvents = events.filter((e) => e.isFeatured);
  const favGenreEvents =
    favoriteGenres.length > 0
      ? events.filter((e) => e.genres.some((g) => favoriteGenres.includes(g)))
      : [];

  const points = meData?.me?.profile?.points ?? 0;
  const dayLine = new Date()
    .toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" })
    .replace(/\./g, "")
    .toUpperCase()
    .replace(/,? /, " · ");
  const isOn = (e: ShowEvent) =>
    showIsOn({
      startsAt: new Date(e.startsAt),
      doorsAt: e.doorsAt ? new Date(e.doorsAt) : null,
      endsAt: e.endsAt ? new Date(e.endsAt) : null,
    });
  const playingNow = todayEvents.filter(isOn);
  const laterTonight = todayEvents.filter((e) => !isOn(e));
  const comingUp = events.filter((e) => !isTonight(e, today));

  const card = (e: ShowEvent, options: { featured?: boolean; highlight?: boolean } = {}) => (
    <EventCard key={e.id} event={e} today={today} onToggleGoing={toggleRsvp} {...options} />
  );

  return (
    <div className="page-enter" style={{ minHeight: "100vh", background: "#f2e8d3" }} {...handlers}>
      {toast}
      {refreshing && <RefreshingIndicator />}

      {/* HList header: the day in big type on the sky band, points on the right */}
      <header
        style={{
          position: "relative",
          height: 96,
          background: "#a9c8e2",
          borderBottom: "2.5px solid #241c2b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <h1 className="h-disp" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>
          {view === "mine" ? "My Shows" : isSearching ? "Results" : "Tonight"}
        </h1>
        <span style={{ marginTop: 6, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em" }}>
          {loading
            ? " "
            : isSearching
              ? `${filtered.length} SHOW${filtered.length !== 1 ? "S" : ""} FOUND`
              : `${dayLine} · ${playingNow.length} LIVE NOW`}
        </span>
        <StoreLink points={points} style={{ position: "absolute", right: 14, top: 20 }} />
      </header>

      <ViewToggle view={view} onPick={pick} />

      {view === "mine" ? (
        <MyEventsScreen embedded onBrowse={() => pick("all")} />
      ) : (
        <div style={{ padding: "16px 16px 7rem", maxWidth: 700, margin: "0 auto" }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <div
              role="search"
              className="h-stk"
              style={{
                flex: 1,
                minWidth: 0,
                height: 48,
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "0 12px",
              }}
            >
              <Search size={18} strokeWidth={2.4} aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={hint}
                aria-label="Search shows"
                type="search"
                autoFocus={focus}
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
              {!query && <ScanButton onMessage={show} />}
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
            <Link
              href="/following"
              aria-label="Bands you follow"
              title="Bands you follow"
              className="h-stk"
              style={{ ...SQUARE, width: 48, height: 48, flexShrink: 0, background: "#f5cdd9" }}
            >
              <Heart size={20} strokeWidth={2.4} aria-hidden />
            </Link>
          </div>

          {/* The quick chips scroll sideways; the fade at the right edge says there's more. */}
          <div style={{ position: "relative", marginBottom: genresOpen ? 10 : 20 }}>
            <div
              className="no-scrollbar"
              style={{
                display: "flex",
                gap: 8,
                overflowX: "auto",
                padding: "2px 28px 6px 0",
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
              <button
                type="button"
                className="h-chip"
                aria-expanded={genresOpen}
                aria-pressed={activeGenre !== null}
                onClick={() => setGenresOpen((o) => !o)}
                style={{ textTransform: activeGenre ? "capitalize" : undefined }}
              >
                {activeGenre ? genreLabel(activeGenre) : "Genres"} {genresOpen ? "▴" : "▾"}
              </button>
            </div>
            <div
              aria-hidden
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 6,
                width: 32,
                pointerEvents: "none",
                background: "linear-gradient(to right, rgba(251,244,227,0), var(--cream, #fbf4e3))",
              }}
            />
          </div>
          {genresOpen && (
            <div
              role="group"
              aria-label="Genres"
              style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}
            >
              {EVENT_GENRES.map((g) => {
                const active = activeGenre === g;
                return (
                  <button
                    key={g}
                    type="button"
                    className="h-chip"
                    aria-pressed={active}
                    onClick={() => {
                      setActiveGenre(active ? null : g);
                      setGenresOpen(false);
                    }}
                    style={{ textTransform: "capitalize" }}
                  >
                    {genreLabel(g)}
                  </button>
                );
              })}
            </div>
          )}

          <SearchTip searched={!!query} />
          <RecentSearches typed={query} onPick={setQuery} />
          <LinkJump typed={query} />
          <SearchMatches typed={query} onBandShows={setBandShowIds} />

          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <EventCardSkeleton key={i} />)
          ) : isSearching ? (
            filtered.length === 0 ? (
              <Empty
                title="No shows found"
                text={
                  q
                    ? `Nothing matches "${query.trim()}". Check the spelling, or try a band, a venue or a street.`
                    : "Nothing on for that. Try another day or genre."
                }
              >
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
              <HostAShow />
              {playingNow.length > 0 && (
                <Section title="Playing now" count={playingNow.length}>
                  {playingNow.map((e) => card(e))}
                </Section>
              )}
              {laterTonight.length > 0 && (
                <Section title="Later tonight" count={laterTonight.length}>
                  {laterTonight.map((e) => card(e))}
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
              {comingUp.length > 0 && (
                <Section title="Coming up" count={comingUp.length}>
                  {comingUp.slice(0, 12).map((e) => card(e))}
                </Section>
              )}
              {todayEvents.length === 0 && comingUp.length === 0 && (
                <Empty title="Quiet night in Toronto" text="Check back soon for upcoming shows!" />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Players can post their own shows; this keeps that in sight on the list of shows. */
function HostAShow() {
  return (
    <Link
      href="/create-event"
      className="h-stk"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 14px",
        marginBottom: 22,
        textDecoration: "none",
        color: "#241c2b",
      }}
    >
      <span
        aria-hidden
        style={{
          width: 42,
          height: 42,
          borderRadius: 10,
          border: "2px solid #241c2b",
          background: "#efb187",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Mic size={20} strokeWidth={2.2} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="h-disp" style={{ display: "block", fontSize: 15 }}>
          Host a Show
        </span>
        <span style={{ display: "block", color: "#5d5163", fontSize: 12 }}>
          Playing a gig or a jam? Put it on the map.
        </span>
      </span>
      <ChevronRight size={20} strokeWidth={2.4} aria-hidden />
    </Link>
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
  const playing =
    tonight &&
    showIsOn({
      startsAt: new Date(e.startsAt),
      doorsAt: e.doorsAt ? new Date(e.doorsAt) : null,
      endsAt: e.endsAt ? new Date(e.endsAt) : null,
    });
  const color = genreColor(genre);
  const friendsGoing = e.friendsGoing.length > 0;

  return (
    <article className="h-stk" style={{ padding: "8px 10px 8px 8px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48 }}>
        {playing ? (
          <span
            aria-hidden
            style={{
              width: 48,
              height: 48,
              flex: "none",
              borderRadius: "50%",
              background: "#fbf4e3",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: color,
                border: "2px solid #241c2b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span className="eq" style={{ height: 13, gap: 1.5 }}>
                <i style={{ width: 2.5 }} />
                <i style={{ width: 2.5 }} />
                <i style={{ width: 2.5 }} />
              </span>
            </span>
          </span>
        ) : (
          <span
            style={{
              width: 52,
              flex: "none",
              textAlign: "center",
              fontSize: 12,
              fontWeight: 700,
              padding: "5px 0",
              background: color,
              border: "2px solid #241c2b",
              borderRadius: 4,
              lineHeight: 1.25,
            }}
          >
            {!tonight && <span style={{ display: "block" }}>{showDay(e.startsAt)}</span>}
            {showTime(e.startsAt).replace(":00", "").replace(/\s/g, "")}
          </span>
        )}
        {tonight && <span className="sr-only">TONIGHT</span>}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
          <Link
            href={headlinerPath(e)}
            style={{
              fontWeight: 700,
              fontSize: 16,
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
              fontSize: 13,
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
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 5,
            flex: "none",
          }}
        >
          {playing ? (
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 7px",
                background: "#241c2b",
                color: "#f2d184",
                borderRadius: 3,
              }}
            >
              LIVE
            </span>
          ) : isFree(e.priceMinCents) ? (
            <FreePill />
          ) : (
            <span style={{ fontSize: 13, fontWeight: 700 }}>{priceText(e)}</span>
          )}
          {featured && <Tag background="#f2d184">FEATURED</Tag>}
          <button
            type="button"
            aria-pressed={going}
            onClick={() => onToggleGoing(e)}
            className="h-chip"
            style={{
              height: 30,
              padding: "0 9px",
              fontSize: 12,
              background: going ? "#a6d9b9" : "#fbf4e3",
            }}
          >
            {going ? (
              <Check size={13} strokeWidth={3} aria-hidden />
            ) : (
              <Plus size={13} strokeWidth={3} aria-hidden />
            )}
            Going
          </button>
        </div>
      </div>

      {(friendsGoing || tickets) && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <div style={{ minWidth: 0, flex: 1 }}>{friendsGoing && <GoingChips event={e} />}</div>
          {tickets && (
            <a
              href={tickets}
              target="_blank"
              rel="noreferrer"
              className="h-chip"
              style={{ height: 30, fontSize: 12, background: "#f2d184" }}
            >
              <Ticket size={13} strokeWidth={2.6} aria-hidden />
              {ticketLabel(e)}
            </a>
          )}
        </div>
      )}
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

type View = "all" | "mine";

/** The slider under the header: every show, or just yours. */
function ViewToggle({ view, onPick }: { view: View; onPick: (view: View) => void }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "14px 16px 0" }}>
      <div
        role="tablist"
        aria-label="Which shows"
        className="h-stk"
        style={{
          position: "relative",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          width: "100%",
          maxWidth: 360,
          padding: 4,
          borderRadius: 999,
        }}
      >
        <span
          aria-hidden
          style={{
            position: "absolute",
            top: 4,
            bottom: 4,
            left: 4,
            width: "calc(50% - 4px)",
            borderRadius: 999,
            background: "#b9a6e3",
            border: "2px solid #241c2b",
            transform: view === "mine" ? "translateX(100%)" : "none",
            transition: "transform 0.2s ease",
          }}
        />
        {(
          [
            ["all", "All shows"],
            ["mine", "My shows"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={view === value}
            onClick={() => onPick(value)}
            style={{
              position: "relative",
              border: 0,
              background: "transparent",
              padding: "8px 0",
              fontFamily: "inherit",
              fontWeight: 700,
              fontSize: 13,
              color: "#241c2b",
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
