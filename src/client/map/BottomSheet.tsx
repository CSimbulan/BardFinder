"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOpenStatus } from "@/client/hooks/use-open-status";
import { VENUE_QUERY } from "@/client/operations";
import { typeLabel, type MapVenue } from "@/lib/venues";
import { VenueGlyph } from "@/client/components/VenueGlyph";
import { SheetExpanded, SheetTonight } from "./SheetShows";

// The panel that slides up when a pin is tapped, carried over from the old map page. Drag it
// between three heights; drag it down past the lowest to close. It stands on top of the bottom
// nav rather than behind it, so its last lines (Visit Website) can always be scrolled into view.

/** Heights, as a percentage of the space above the bottom nav: collapsed, default, expanded. */
const SNAPS = [42, 55, 88] as const;
const DEFAULT_SNAP = 1;

/** The bottom nav's height in pixels (--bf-nav-h in globals.css). */
function navHeight() {
  return (
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bf-nav-h")) || 0
  );
}

/**
 * How much of the screen the open sheet and the nav under it cover, as a fraction, so the map
 * can keep its venue in view above them.
 */
export function sheetOpenCover() {
  const nav = navHeight();
  const screen = window.innerHeight;
  return (nav + ((screen - nav) * SNAPS[DEFAULT_SNAP]) / 100) / screen;
}

/** "Open now · closes 2 AM" line, plus the week's hours when the sheet is expanded. */
function VenueHours({ hours, expanded }: { hours: string | null; expanded: boolean }) {
  const status = useOpenStatus(hours);
  if (!hours || !status) {
    return (
      <p style={{ color: "#5d5163", fontSize: "11px", margin: "2px 0 0" }}>
        🕐 {hours ? "Checking hours" : "Hours not listed"}
      </p>
    );
  }
  const color = status.unknown ? "#8a6410" : status.isOpen ? "#2f7048" : "#a83a2a";
  return (
    <div style={{ marginTop: 2 }}>
      <p style={{ color, fontSize: "12px", fontWeight: 700, margin: 0 }}>🕐 {status.label}</p>
      {expanded && (
        <div
          style={{
            marginTop: 6,
            display: "grid",
            gridTemplateColumns: "auto 1fr",
            columnGap: 12,
            rowGap: 2,
          }}
        >
          {status.weekly.map((d) => (
            <div key={d.day} style={{ display: "contents" }}>
              <span
                style={{
                  color: d.isToday ? "#241c2b" : "#5d5163",
                  fontSize: "11px",
                  fontWeight: d.isToday ? 800 : 600,
                }}
              >
                {d.day}
              </span>
              <span
                style={{
                  color: d.isToday ? "#241c2b" : "#5d5163",
                  fontSize: "11px",
                  fontWeight: d.isToday ? 800 : 400,
                }}
              >
                {d.text}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type Drag = { startY: number; startHeight: number; height: number };

export function BottomSheet({
  venue: summary,
  onClose,
  onCheckIn,
}: {
  venue: MapVenue;
  onClose: () => void;
  /** Opens the QR scanner for this venue. */
  onCheckIn: () => void;
}) {
  // The map has a summary of each venue; load the rest (phone, offers…).
  const { data } = useQuery(VENUE_QUERY, { variables: { id: summary.id } });
  const details = data?.venue;
  const venue = {
    id: summary.id,
    name: details?.name ?? summary.name,
    venueType: details?.venueType ?? summary.venueType,
    address: details?.address ?? summary.address,
    phone: details?.phone ?? null,
    hours: details ? details.hours : summary.hours,
    website: details ? details.website : summary.website,
    specialOffers: details?.specialOffers ?? [],
    points: details?.points ?? summary.points,
  };

  const [snapIndex, setSnapIndex] = useState<number>(DEFAULT_SNAP);
  const [drag, setDrag] = useState<Drag | null>(null);
  const height = drag ? drag.height : SNAPS[snapIndex]!;
  const expanded = snapIndex === 2;

  const startDrag = (clientY: number) =>
    setDrag({ startY: clientY, startHeight: SNAPS[snapIndex]!, height: SNAPS[snapIndex]! });
  const moveDrag = useCallback((clientY: number) => {
    setDrag((d) => {
      if (!d) return d;
      const delta = d.startY - clientY; // positive = dragging up
      const next = d.startHeight + (delta / (window.innerHeight - navHeight())) * 100;
      return { ...d, height: Math.min(92, Math.max(20, next)) };
    });
  }, []);
  const endDrag = () => {
    if (!drag) return;
    // Snap to the nearest height, or close when dragged well below the lowest.
    const nearest = SNAPS.map((s, i) => ({ i, d: Math.abs(s - drag.height) })).sort(
      (a, b) => a.d - b.d,
    )[0]!.i;
    setDrag(null);
    if (nearest === 0 && drag.height < 30) onClose();
    else setSnapIndex(nearest);
  };
  const endDragRef = useRef(endDrag);
  useEffect(() => {
    endDragRef.current = endDrag;
  });

  // Mouse drags (desktop) keep going outside the handle.
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const move = (e: MouseEvent) => moveDrag(e.clientY);
    const up = () => endDragRef.current();
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [dragging, moveDrag]);

  return (
    <>
      {/* Backdrop: tapping the map closes the sheet; dims when expanded */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 40,
          background: expanded ? "rgba(251,244,227,0.4)" : "transparent",
          transition: "background 0.3s",
        }}
      />

      {/* Sheet */}
      <div
        role="dialog"
        aria-label={venue.name}
        style={{
          position: "fixed",
          bottom: "var(--bf-nav-h)",
          left: 0,
          right: 0,
          zIndex: 50,
          // Solid, so the map doesn't show through the text.
          background: "#fbf4e3",
          borderRadius: "1.75rem 1.75rem 0 0",
          border: "1px solid rgba(156,198,230,0.2)",
          borderBottom: "none",
          height: `calc((100dvh - var(--bf-nav-h)) * ${height / 100})`,
          transition: dragging ? "none" : "height 0.35s cubic-bezier(0.22,1,0.36,1)",
          overflowY: expanded ? "auto" : "hidden",
          boxShadow: "0 -8px 60px rgba(251,244,227,0.7), 0 -1px 0 rgba(156,198,230,0.12)",
          animation: "bf-sheet-up 0.35s cubic-bezier(0.22,1,0.36,1)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Drag handle: drag here, or press Enter to expand and collapse */}
        <div
          role="button"
          tabIndex={0}
          aria-label={expanded ? "Show less" : "Show more"}
          aria-expanded={expanded}
          onTouchStart={(e) => startDrag(e.touches[0]!.clientY)}
          onTouchMove={(e) => moveDrag(e.touches[0]!.clientY)}
          onTouchEnd={() => endDrag()}
          onMouseDown={(e) => {
            e.preventDefault();
            startDrag(e.clientY);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            setSnapIndex(expanded ? DEFAULT_SNAP : 2);
          }}
          style={{
            padding: "14px 0 10px",
            cursor: "row-resize",
            flexShrink: 0,
            userSelect: "none",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
          }}
        >
          <div
            style={{
              width: dragging ? 56 : 40,
              height: 5,
              borderRadius: 999,
              background: dragging ? "rgba(156,198,230,0.6)" : "rgba(36,28,43,0.2)",
              transition: "all 0.2s",
            }}
          />
          <div
            style={{
              fontSize: "10px",
              color: "#5d5163",
              letterSpacing: "0.05em",
              fontWeight: 700,
            }}
          >
            {expanded ? "▼ drag to close" : "▲ drag for more"}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: "0 20px 2rem", overflowY: "auto", flex: 1 }}>
          {/* Venue header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 16,
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "14px",
                    background:
                      "linear-gradient(135deg,rgba(156,198,230,0.15),rgba(185,166,227,0.15))",
                    border: "1px solid rgba(156,198,230,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.6rem",
                    flexShrink: 0,
                  }}
                >
                  <VenueGlyph type={venue.venueType} />
                </div>
                <div>
                  <h2
                    style={{
                      fontFamily: "'Space Mono', monospace",
                      fontWeight: 900,
                      color: "#241c2b",
                      fontSize: "1.3rem",
                      margin: "0 0 4px",
                      lineHeight: 1.1,
                    }}
                  >
                    {venue.name}
                  </h2>
                  <span
                    style={{
                      background: "rgba(156,198,230,0.1)",
                      border: "1px solid rgba(156,198,230,0.2)",
                      borderRadius: 999,
                      padding: "2px 10px",
                      fontSize: "10px",
                      color: "#2f6584",
                      fontWeight: 700,
                      textTransform: "capitalize",
                    }}
                  >
                    {typeLabel(venue.venueType)}
                  </span>
                </div>
              </div>
              {venue.address && (
                <p style={{ color: "#5d5163", fontSize: "12px", margin: "0 0 2px" }}>
                  {venue.address}
                </p>
              )}
              {venue.phone && (
                <p style={{ color: "#5d5163", fontSize: "11px", margin: 0 }}>
                  📞{" "}
                  <a href={`tel:${venue.phone}`} style={{ color: "inherit" }}>
                    {venue.phone}
                  </a>
                </p>
              )}
              <VenueHours hours={venue.hours} expanded={expanded} />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              style={{
                background: "rgba(36,28,43,0.07)",
                border: "1px solid rgba(36,28,43,0.1)",
                borderRadius: "50%",
                width: 34,
                height: 34,
                color: "#5d5163",
                cursor: "pointer",
                fontSize: "1rem",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ✕
            </button>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
            {/* Check-ins open while a show is on here (doors to end). */}
            {details?.showOnNow && (
              <button
                type="button"
                onClick={onCheckIn}
                style={{
                  flex: 1,
                  padding: "13px 10px",
                  background: "#b9a6e3",
                  border: "none",
                  borderRadius: "1rem",
                  color: "#241c2b",
                  fontWeight: 800,
                  fontSize: "13px",
                  cursor: "pointer",
                  boxShadow: "0 4px 20px rgba(185,166,227,0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  fontFamily: "'Space Mono', monospace",
                }}
              >
                Check In · +{venue.points} pts
              </button>
            )}
            <Link
              href={`/venue/${venue.id}`}
              style={{
                flex: 1,
                padding: "13px 10px",
                background: "#9cc6e6",
                borderRadius: "1rem",
                color: "#241c2b",
                fontWeight: 800,
                fontSize: "13px",
                boxShadow: "0 4px 20px rgba(156,198,230,0.3)",
                fontFamily: "'Space Mono', monospace",
                textAlign: "center",
                textDecoration: "none",
              }}
            >
              View Venue
            </Link>
          </div>

          <SheetTonight events={details?.upcomingEvents ?? []} />
          {expanded && <SheetExpanded events={details?.upcomingEvents ?? []} />}

          {/* Supporter offers */}
          {venue.specialOffers.map((offer) => (
            <div
              key={offer}
              style={{
                background: "rgba(166,217,185,0.08)",
                border: "1px solid rgba(166,217,185,0.2)",
                borderRadius: "0.75rem",
                padding: "10px 14px",
                marginBottom: 14,
              }}
            >
              <p style={{ color: "#2f7048", fontWeight: 700, fontSize: "12px", margin: 0 }}>
                🎁 {offer}
              </p>
            </div>
          ))}

          {/* Website */}
          {venue.website && (
            <a
              href={venue.website}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                padding: "11px",
                background: "rgba(36,28,43,0.04)",
                border: "1px solid rgba(36,28,43,0.08)",
                borderRadius: "0.75rem",
                color: "#5d5163",
                fontWeight: 700,
                fontSize: "12px",
                textDecoration: "none",
              }}
            >
              Visit Website →
            </a>
          )}

          {/* Expanded: points info */}
          {expanded && (
            <div
              style={{
                marginTop: 16,
                padding: "12px 14px",
                background: "rgba(156,198,230,0.06)",
                border: "1px solid rgba(156,198,230,0.12)",
                borderRadius: "0.75rem",
              }}
            >
              <p
                style={{
                  color: "#5d5163",
                  fontSize: "10px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  margin: "0 0 6px",
                }}
              >
                CHECK-IN POINTS
              </p>
              <p
                style={{
                  color: "#2f6584",
                  fontWeight: 800,
                  fontSize: "1.2rem",
                  margin: 0,
                  fontFamily: "'Space Mono', monospace",
                }}
              >
                +{venue.points} pts
              </p>
              <p style={{ color: "#5d5163", fontSize: "11px", margin: "2px 0 0" }}>
                Scan the QR code at this venue to earn
              </p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes bf-sheet-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </>
  );
}
