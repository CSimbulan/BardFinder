"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { ArtistFieldsFragment } from "@/gql/graphql";
import { genreLabel } from "@/lib/character";
import { showDay, showTime } from "@/lib/events";
import {
  isTonight,
  priceColor,
  priceText,
  ticketLabel,
  ticketLink,
  type ShowEvent,
} from "@/client/events/shared";

// The artist page's pieces, ported from the old app: the header card with music links, and the
// upcoming and past shows. Used by the name-based artist page and by artist profiles.

export const cardStyle: CSSProperties = {
  background: "rgba(10,10,30,0.85)",
  border: "1px solid rgba(34,211,238,0.2)",
  borderRadius: "1.25rem",
  padding: "1.25rem",
  marginBottom: 14,
};

function SocialBtn({
  href,
  label,
  emoji,
  color,
}: {
  href: string | null | undefined;
  label: string;
  emoji: string;
  color: string;
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        background: color,
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 999,
        padding: "6px 14px",
        color: "white",
        fontWeight: 700,
        fontSize: "12px",
        textDecoration: "none",
      }}
    >
      <span aria-hidden>{emoji}</span> {label}
    </a>
  );
}

/** A set's time and length: "9:30 PM · 40 min", "9:30 PM", "40 min" or "". */
export function setText(slot: { setStartsAt?: string | null; setMinutes?: number | null }) {
  return [
    slot.setStartsAt && showTime(slot.setStartsAt),
    slot.setMinutes && `${slot.setMinutes} min`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The artist card: avatar, name, genre, an optional bio and the music links. */
export function ArtistHeader({
  artistName,
  genre,
  bio,
  links,
  children,
}: {
  artistName: string;
  genre: string | null | undefined;
  bio?: string | null;
  links: ArtistFieldsFragment["links"] | null | undefined;
  /** Extra controls at the bottom of the card. */
  children?: ReactNode;
}) {
  const hasLinks =
    !!links && Object.values(links).some((v) => typeof v === "string" && v.startsWith("http"));
  return (
    <div style={cardStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          marginBottom: hasLinks || bio || children ? 14 : 0,
        }}
      >
        <div
          aria-hidden
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            flexShrink: 0,
            background: "linear-gradient(135deg,#a855f7,#ec4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.8rem",
            border: "3px solid rgba(168,85,247,0.4)",
            boxShadow: "0 0 20px rgba(168,85,247,0.3)",
          }}
        >
          🎤
        </div>
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "1.4rem",
              margin: "0 0 4px",
              overflowWrap: "anywhere",
            }}
          >
            {artistName}
          </h1>
          {genre && (
            <span
              style={{
                background: "rgba(34,211,238,0.1)",
                border: "1px solid rgba(34,211,238,0.2)",
                borderRadius: 999,
                padding: "2px 10px",
                fontSize: "11px",
                color: "#22d3ee",
                fontWeight: 700,
                textTransform: "capitalize",
              }}
            >
              {genreLabel(genre)}
            </span>
          )}
        </div>
      </div>

      {bio && (
        <p
          style={{
            color: "rgba(255,255,255,0.6)",
            fontSize: "13px",
            lineHeight: 1.6,
            margin: "0 0 14px",
            whiteSpace: "pre-line",
            overflowWrap: "anywhere",
          }}
        >
          {bio}
        </p>
      )}

      {/* Music links */}
      {links && hasLinks && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <SocialBtn href={links.spotify} label="Spotify" emoji="🎧" color="rgba(30,215,96,0.2)" />
          <SocialBtn
            href={links.appleMusic}
            label="Apple Music"
            emoji="🍎"
            color="rgba(252,60,68,0.2)"
          />
          <SocialBtn
            href={links.bandcamp}
            label="Bandcamp"
            emoji="🎵"
            color="rgba(29,222,194,0.2)"
          />
          <SocialBtn
            href={links.soundcloud}
            label="SoundCloud"
            emoji="☁️"
            color="rgba(255,85,0,0.2)"
          />
          <SocialBtn
            href={links.instagram}
            label="Instagram"
            emoji="📸"
            color="rgba(225,48,108,0.2)"
          />
          <SocialBtn href={links.website} label="Website" emoji="🌐" color="rgba(34,211,238,0.2)" />
        </div>
      )}
      {children}
    </div>
  );
}

/** Upcoming shows (with I'm Going and tickets) and past shows. */
export function ArtistShows({
  upcoming,
  past,
  today,
  toggleRsvp,
}: {
  upcoming: ShowEvent[];
  past: ShowEvent[];
  today: string;
  toggleRsvp: (event: ShowEvent) => void;
}) {
  return (
    <>
      {/* Upcoming shows */}
      {upcoming.length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <h2
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.1em",
              marginBottom: 10,
            }}
          >
            UPCOMING SHOWS ({upcoming.length})
          </h2>
          {upcoming.map((e) => (
            <UpcomingShow key={e.id} event={e} today={today} onToggleGoing={toggleRsvp} />
          ))}
        </section>
      )}

      {/* Past shows */}
      {past.length > 0 && (
        <section>
          <h2
            style={{
              color: "rgba(255,255,255,0.3)",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.1em",
              marginBottom: 10,
            }}
          >
            PAST SHOWS
          </h2>
          {past.map((e) => (
            <Link key={e.id} href={`/venue/${e.venue.id}`} style={{ textDecoration: "none" }}>
              <div
                style={{
                  background: "rgba(10,10,30,0.5)",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderRadius: "1rem",
                  padding: "10px 14px",
                  marginBottom: 8,
                  opacity: 0.6,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <p style={{ color: "white", fontWeight: 700, margin: 0, fontSize: "13px" }}>
                    {e.venue.name}
                  </p>
                  <p style={{ color: "rgba(255,255,255,0.4)", margin: 0, fontSize: "11px" }}>
                    {showDay(e.startsAt, { comma: true })} · {showTime(e.startsAt)}
                  </p>
                </div>
                <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px" }}>→</span>
              </div>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}

function UpcomingShow({
  event: e,
  today,
  onToggleGoing,
}: {
  event: ShowEvent;
  today: string;
  onToggleGoing: (event: ShowEvent) => void;
}) {
  const tonight = isTonight(e, today);
  const going = e.isGoing;
  const tickets = ticketLink(e);
  return (
    <div
      style={{
        background: "rgba(10,10,30,0.85)",
        border: `1px solid ${tonight ? "rgba(251,191,36,0.35)" : "rgba(34,211,238,0.15)"}`,
        borderRadius: "1.25rem",
        padding: "1rem",
        marginBottom: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 10,
        }}
      >
        <div>
          {tonight && (
            <span
              style={{
                background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
                borderRadius: 999,
                padding: "2px 8px",
                fontSize: "10px",
                fontWeight: 800,
                color: "white",
                display: "inline-block",
                marginBottom: 4,
              }}
            >
              TONIGHT
            </span>
          )}
          <p
            style={{
              color: "white",
              fontWeight: 700,
              margin: "0 0 2px",
              fontFamily: "Poppins,sans-serif",
            }}
          >
            {showDay(e.startsAt, { comma: true })}
          </p>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "12px", margin: "0 0 2px" }}>
            🕐 {showTime(e.startsAt)}
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <p style={{ color: priceColor(e), fontWeight: 800, fontSize: "1rem", margin: 0 }}>
            {priceText(e, "🆓 Free")}
          </p>
        </div>
      </div>

      {/* Venue */}
      <Link href={`/venue/${e.venue.id}`} style={{ textDecoration: "none" }}>
        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "0.75rem",
            padding: "8px 12px",
            marginBottom: 10,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <p style={{ color: "white", fontWeight: 700, margin: 0, fontSize: "13px" }}>
              {e.venue.name}
            </p>
            {e.venue.address && (
              <p style={{ color: "rgba(255,255,255,0.35)", margin: 0, fontSize: "11px" }}>
                {e.venue.address}
              </p>
            )}
          </div>
          <span style={{ color: "#22d3ee", fontSize: "13px" }}>→</span>
        </div>
      </Link>

      {/* Ticket + RSVP buttons */}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          aria-pressed={going}
          onClick={() => onToggleGoing(e)}
          style={{
            flex: 1,
            padding: "9px",
            background: going
              ? "linear-gradient(135deg,#22c55e,#16a34a)"
              : "rgba(255,255,255,0.05)",
            border: `1px solid ${going ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.12)"}`,
            borderRadius: 999,
            color: "white",
            fontWeight: 700,
            fontSize: "12px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          {going ? "✓ I'm Going!" : "+ I'm Going"}
        </button>

        {/* Ticket link: the show's own, or the venue's website */}
        {tickets && (
          <a
            href={tickets}
            target="_blank"
            rel="noreferrer"
            style={{
              flex: 1,
              padding: "9px",
              background: "rgba(251,191,36,0.15)",
              border: "1px solid rgba(251,191,36,0.3)",
              borderRadius: 999,
              color: "#fbbf24",
              fontWeight: 700,
              fontSize: "12px",
              textDecoration: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            🎟️ {ticketLabel(e)}
          </a>
        )}
      </div>
    </div>
  );
}
