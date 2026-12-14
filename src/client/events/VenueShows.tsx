"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { genreLabel } from "@/lib/genres";
import { genreColor, isFree, showDay, showTime } from "@/lib/events";
import { distanceMeters } from "@/lib/venues";
import { VenueGlyph } from "@/client/components/VenueGlyph";
import {
  artistPath,
  FreePill,
  mainGenre,
  priceColor,
  priceText,
  ticketLabel,
  type ShowEvent,
} from "./shared";

// The venue page's show sections, ported from the old app's Venue.jsx: tonight's shows with their
// details (and, below them, the page's Check In button), the next few shows, and other venues with
// shows tonight. The old AGE pill showed a made-up "19+" for every venue, so it's left out until
// venues have real age limits.

const sectionCard = {
  background: "rgba(251,244,227,0.9)",
  borderRadius: "1.25rem",
  padding: "1.25rem",
  marginBottom: 14,
} as const;

const sectionTitle = {
  color: "#5d5163",
  fontSize: "10px",
  fontWeight: 700,
  letterSpacing: "0.15em",
} as const;

function StatPill({
  icon,
  label,
  value,
  color = "#2f6584",
}: {
  icon: string;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div
      style={{
        background: `${color}10`,
        border: `1px solid ${color}30`,
        borderRadius: "0.875rem",
        padding: "10px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        minWidth: 0,
      }}
    >
      <span aria-hidden style={{ fontSize: "1.1rem" }}>
        {icon}
      </span>
      <span
        style={{
          color: "#5d5163",
          fontSize: "9px",
          fontWeight: 700,
          letterSpacing: "0.1em",
        }}
      >
        {label}
      </span>
      <span
        style={{
          color: "#241c2b",
          fontWeight: 800,
          fontSize: "13px",
          fontFamily: "'Space Mono', monospace",
        }}
      >
        {value}
      </span>
    </div>
  );
}

/** Tonight's shows here, with doors, show time and cover. */
export function VenueTonight({ events, footer }: { events: ShowEvent[]; footer?: ReactNode }) {
  if (events.length === 0) return null;
  return (
    <section style={{ ...sectionCard, border: "2px solid #241c2b" }}>
      <h2 style={{ ...sectionTitle, margin: "0 0 14px" }}>TONIGHT</h2>
      {events.map((e) => {
        const genre = mainGenre(e);
        const color = genreColor(genre);
        return (
          <div key={e.id} style={{ marginBottom: 14 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <Link href={artistPath(e.artistName)} style={{ textDecoration: "none" }}>
                  <h3
                    style={{
                      fontFamily: "'Space Mono', monospace",
                      fontWeight: 900,
                      color: "#241c2b",
                      fontSize: "1.2rem",
                      margin: "0 0 4px",
                    }}
                  >
                    {e.artistName}
                  </h3>
                </Link>
                {genre && (
                  <span
                    style={{
                      background: `${color}20`,
                      border: `1px solid ${color}40`,
                      borderRadius: 999,
                      padding: "2px 10px",
                      fontSize: "10px",
                      fontWeight: 700,
                      color,
                      textTransform: "capitalize",
                    }}
                  >
                    {genreLabel(genre)}
                  </span>
                )}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                {isFree(e.priceMinCents) ? (
                  <p style={{ margin: "0 0 4px" }}>
                    <FreePill />
                  </p>
                ) : (
                  <p
                    style={{
                      color: priceColor(e),
                      fontWeight: 900,
                      fontSize: "1.1rem",
                      margin: "0 0 2px",
                      fontFamily: "'Space Mono', monospace",
                    }}
                  >
                    {priceText(e)}
                  </p>
                )}
                {e.ticketUrl && (
                  <a
                    href={e.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: "10px",
                      color: "#2f6584",
                      fontWeight: 700,
                      textDecoration: "none",
                    }}
                  >
                    {ticketLabel(e)} →
                  </a>
                )}
              </div>
            </div>

            {/* Show details grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
              <StatPill icon="🚪" label="DOORS" value={e.doorsAt ? showTime(e.doorsAt) : "TBA"} />
              <StatPill icon="🎵" label="SHOW" value={showTime(e.startsAt)} color="#5a4a94" />
              <StatPill icon="🎟️" label="COVER" value={priceText(e, "Free")} color="#8a6410" />
            </div>

            {/* Spotify / social links */}
            {(e.links.spotify || e.links.instagram) && (
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                {e.links.spotify && (
                  <a
                    href={e.links.spotify}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      padding: "9px",
                      background: "rgba(30,215,96,0.1)",
                      border: "2px solid #241c2b",
                      borderRadius: "0.75rem",
                      color: "#1ed760",
                      fontWeight: 700,
                      fontSize: "12px",
                      textDecoration: "none",
                    }}
                  >
                    Spotify
                  </a>
                )}
                {e.links.instagram && (
                  <a
                    href={e.links.instagram}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      padding: "9px",
                      background: "rgba(225,48,108,0.1)",
                      border: "2px solid #241c2b",
                      borderRadius: "0.75rem",
                      color: "#e1306c",
                      fontWeight: 700,
                      fontSize: "12px",
                      textDecoration: "none",
                    }}
                  >
                    Instagram
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
      {footer}
    </section>
  );
}

/** How many future shows the venue page lists before "Show all". */
const UPCOMING_SHOWN = 5;

/** Every future show here after tonight, the first few until "Show all". */
export function VenueUpcoming({ events }: { events: ShowEvent[] }) {
  const [all, setAll] = useState(false);
  if (events.length === 0) {
    return (
      <section style={{ ...sectionCard, border: "2px solid #241c2b" }}>
        <h2 style={{ ...sectionTitle, margin: "0 0 8px" }}>FUTURE SHOWS</h2>
        <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>Nothing booked here yet.</p>
      </section>
    );
  }
  const shown = all ? events : events.slice(0, UPCOMING_SHOWN);
  return (
    <section aria-label="Future shows" style={{ ...sectionCard, border: "2px solid #241c2b" }}>
      <h2 style={{ ...sectionTitle, margin: "0 0 12px" }}>FUTURE SHOWS ({events.length})</h2>
      {shown.map((e) => (
        <div
          key={e.id}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            padding: "9px 0",
            borderBottom: "2px solid #241c2b",
          }}
        >
          <Link href={`/event/${e.id}`} style={{ textDecoration: "none", minWidth: 0 }}>
            <p style={{ color: "#241c2b", fontWeight: 700, margin: "0 0 2px", fontSize: "13px" }}>
              {e.title}
            </p>
            <p style={{ color: "#5d5163", margin: 0, fontSize: "11px" }}>
              {showDay(e.startsAt)} · {showTime(e.startsAt)}
              {e.artistName !== e.title ? ` · 🎤 ${e.artistName}` : ""}
            </p>
          </Link>
          {isFree(e.priceMinCents) ? (
            <FreePill />
          ) : (
            <span
              style={{ color: priceColor(e), fontWeight: 700, fontSize: "13px", flexShrink: 0 }}
            >
              {priceText(e)}
            </span>
          )}
        </div>
      ))}
      {events.length > UPCOMING_SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          style={{
            marginTop: 10,
            background: "none",
            border: "none",
            color: "#2f6584",
            fontWeight: 700,
            fontSize: "12px",
            cursor: "pointer",
            padding: 0,
          }}
        >
          {all ? "Show fewer" : `Show all ${events.length}`}
        </button>
      )}
    </section>
  );
}

/** Up to four other venues with a show tonight, nearest first. */
/**
 * ← and → for a sideways row, for a mouse, which can't swipe it (globals.css hides them on touch
 * screens). Each is shown only while the row can scroll that way.
 */
function useScrollArrows(items: number) {
  const row = useRef<HTMLDivElement>(null);
  const [can, setCan] = useState({ left: false, right: false });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = () =>
      setCan({
        left: el.scrollLeft > 1,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const resized = new ResizeObserver(update);
    resized.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      resized.disconnect();
    };
    // Again once the row is drawn or its cards change (shows load after the page).
  }, [items]);
  const scroll = (direction: 1 | -1) =>
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow = (direction: 1 | -1) => {
    const enabled = direction === 1 ? can.right : can.left;
    return (
      <button
        type="button"
        aria-label={direction === 1 ? "Scroll Right" : "Scroll Left"}
        title={direction === 1 ? "Scroll Right" : "Scroll Left"}
        disabled={!enabled}
        onClick={() => scroll(direction)}
        className="h-stk"
        style={{
          width: 30,
          height: 30,
          padding: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#241c2b",
          cursor: enabled ? "pointer" : "default",
          opacity: enabled ? 1 : 0.35,
        }}
      >
        {direction === 1 ? (
          <ChevronRight size={18} strokeWidth={2.6} aria-hidden />
        ) : (
          <ChevronLeft size={18} strokeWidth={2.6} aria-hidden />
        )}
      </button>
    );
  };
  const arrows =
    can.left || can.right ? (
      <div className="bf-scroll-arrows" style={{ display: "flex", gap: 6 }}>
        {arrow(-1)}
        {arrow(1)}
      </div>
    ) : null;
  return { row, arrows };
}

export function NearbyTonight({
  venue,
  tonight,
}: {
  venue: { id: string; latitude: number; longitude: number };
  tonight: ShowEvent[];
}) {
  const firstShow = new Map<string, ShowEvent>();
  for (const e of tonight) {
    if (e.venue.id !== venue.id && !firstShow.has(e.venue.id)) firstShow.set(e.venue.id, e);
  }
  const nearby = [...firstShow.values()]
    .sort((a, b) => distanceMeters(venue, a.venue) - distanceMeters(venue, b.venue))
    .slice(0, 4);
  const { row, arrows } = useScrollArrows(nearby.length);
  if (nearby.length === 0) return null;

  return (
    <section style={{ marginBottom: 14 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          margin: "0 0 10px",
        }}
      >
        <h2 style={{ ...sectionTitle, margin: 0 }}>ALSO LIVE NEARBY TONIGHT</h2>
        {arrows}
      </div>
      <div
        ref={row}
        style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}
        className="no-scrollbar"
      >
        {nearby.map((show) => (
          <Link
            key={show.venue.id}
            href={`/venue/${show.venue.id}`}
            style={{ textDecoration: "none", flexShrink: 0 }}
          >
            <div
              style={{
                width: 160,
                background: "rgba(251,244,227,0.9)",
                border: "2px solid #241c2b",
                borderRadius: "1rem",
                padding: "12px",
                transition: "all 0.2s",
              }}
            >
              <div aria-hidden style={{ fontSize: "1.4rem", marginBottom: 6 }}>
                <VenueGlyph type={show.venue.venueType} />
              </div>
              <p
                style={{
                  color: "#241c2b",
                  fontWeight: 700,
                  fontSize: "12px",
                  margin: "0 0 2px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {show.venue.name}
              </p>
              <p
                style={{
                  color: "#2f6584",
                  fontSize: "11px",
                  margin: "0 0 4px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {show.artistName}
              </p>
              <p style={{ color: "#5d5163", fontSize: "10px", margin: 0 }}>
                {showTime(show.startsAt)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
