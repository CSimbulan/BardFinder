"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { NearbyTonight, VenueTonight, VenueUpcoming } from "@/client/events/VenueShows";
import { isTonight } from "@/client/events/shared";
import { useOpenStatus } from "@/client/hooks/use-open-status";
import { EVENTS_TODAY_QUERY, ME_QUERY, VENUE_QUERY } from "@/client/operations";
import { FriendAvatar } from "@/client/friends/shared";
import { useCheckIn } from "@/client/points/use-check-in";
import { AdminVenueTools, VenueBooking } from "@/client/venues/VenueBooking";
import { typeLabel } from "@/lib/venues";
import { VenueGlyph } from "@/client/components/VenueGlyph";
import { PageHeader } from "./PageHeader";

// A venue's page, carried over from the old app's Venue.jsx: hours, tonight's shows with the
// Check In button, your visits, upcoming shows, other venues live tonight, and directions. The old
// "who's going" count and community tips were placeholders and are gone until they can be real.

/** Visits that make a player a regular, as in the old app. */
const REGULAR_VISITS = 3;

/** "You've been here N times" or "You're a regular here!". */
function VisitHistory({ visits }: { visits: number }) {
  if (visits === 0) return null;
  const isRegular = visits >= REGULAR_VISITS;
  const left = REGULAR_VISITS - visits;
  return (
    <div
      style={{
        background: "linear-gradient(135deg,rgba(156,198,230,0.08),rgba(185,166,227,0.06))",
        border: "1px solid rgba(156,198,230,0.2)",
        borderRadius: "1.25rem",
        padding: "12px 16px",
        marginBottom: 14,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: 44,
          height: 44,
          borderRadius: "50%",
          background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "1.3rem",
          flexShrink: 0,
        }}
      >
        {isRegular ? "⭐" : "🎵"}
      </div>
      <div>
        <p
          style={{
            color: "#241c2b",
            fontWeight: 800,
            margin: "0 0 2px",
            fontFamily: "'Space Mono', monospace",
          }}
        >
          {isRegular
            ? "You're a regular here!"
            : `You've been here ${visits} time${visits !== 1 ? "s" : ""}`}
        </p>
        <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
          {isRegular
            ? "Keep showing up to keep your regular status"
            : `${left} more visit${left !== 1 ? "s" : ""} to become a regular`}
        </p>
      </div>
    </div>
  );
}

type VenueDetails = {
  hours: string | null;
  website: string | null;
  instagram: string | null;
  fromOpenStreetMap: boolean;
};

/** Opening hours, website and Instagram. */
function HoursCard({ venue }: { venue: VenueDetails }) {
  const status = useOpenStatus(venue.hours);
  const color = !status
    ? "rgba(36,28,43,0.4)"
    : status.unknown
      ? "#8a6410"
      : status.isOpen
        ? "#2f7048"
        : "#a83a2a";
  const instagramUrl = venue.instagram
    ? `https://www.instagram.com/${venue.instagram.replace(/^@/, "")}/`
    : null;
  return (
    <div
      style={{
        background: "rgba(251,244,227,0.9)",
        border: "1px solid rgba(36,28,43,0.07)",
        borderRadius: "1.25rem",
        padding: "1.25rem",
        marginBottom: 14,
      }}
    >
      <h2
        style={{
          color: "#5d5163",
          fontSize: "10px",
          fontWeight: 700,
          letterSpacing: "0.15em",
          margin: "0 0 10px",
        }}
      >
        HOURS
      </h2>
      {!venue.hours && (
        <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>Hours not listed yet.</p>
      )}
      {venue.hours && !status && (
        <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>Checking hours</p>
      )}
      {status && (
        <>
          <p
            style={{
              color,
              fontWeight: 800,
              fontSize: "14px",
              margin: "0 0 10px",
              fontFamily: "'Space Mono', monospace",
            }}
          >
            {status.label}
          </p>
          <div
            style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 16, rowGap: 4 }}
          >
            {status.weekly.map((d) => (
              <div key={d.day} style={{ display: "contents" }}>
                <span
                  style={{
                    color: d.isToday ? "#241c2b" : "#5d5163",
                    fontSize: "12px",
                    fontWeight: d.isToday ? 800 : 600,
                  }}
                >
                  {d.day}
                </span>
                <span
                  style={{
                    color: d.isToday ? "#241c2b" : "#5d5163",
                    fontSize: "12px",
                    fontWeight: d.isToday ? 800 : 400,
                  }}
                >
                  {d.text}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      {(venue.website || instagramUrl) && (
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          {venue.website && (
            <a
              href={venue.website}
              target="_blank"
              rel="noreferrer"
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                padding: "9px",
                background: "rgba(36,28,43,0.04)",
                border: "1px solid rgba(36,28,43,0.1)",
                borderRadius: "0.75rem",
                color: "#241c2b",
                fontWeight: 700,
                fontSize: "12px",
                textDecoration: "none",
              }}
            >
              🌐 Website
            </a>
          )}
          {instagramUrl && (
            <a
              href={instagramUrl}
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
                border: "1px solid rgba(225,48,108,0.25)",
                borderRadius: "0.75rem",
                color: "#e1306c",
                fontWeight: 700,
                fontSize: "12px",
                textDecoration: "none",
              }}
            >
              📸 Instagram
            </a>
          )}
        </div>
      )}
      {venue.fromOpenStreetMap && (
        <p style={{ color: "#5d5163", fontSize: "10px", margin: "10px 0 0" }}>
          Venue details ©{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            style={{ color: "inherit" }}
          >
            OpenStreetMap
          </a>{" "}
          contributors
        </p>
      )}
    </div>
  );
}

export function VenueScreen({ id }: { id: string }) {
  const { data, loading } = useQuery(VENUE_QUERY, { variables: { id } });
  const { data: todayData } = useQuery(EVENTS_TODAY_QUERY);
  const { data: meData } = useQuery(ME_QUERY);
  const checkIn = useCheckIn();
  const venue = data?.venue;

  if (!venue) {
    return (
      <div style={{ padding: "0 0 2rem", textAlign: "center" }}>
        <PageHeader title="Venue" />
        <p style={{ color: "#5d5163", marginTop: "4rem" }}>
          {loading ? "Loading venue" : "Venue not found."}
        </p>
      </div>
    );
  }

  const tonightEverywhere = todayData?.eventsToday ?? [];
  const tonight = venue.upcomingEvents.filter((e) => isTonight(e));
  const later = venue.upcomingEvents.filter((e) => !isTonight(e));
  const liveTonight = tonight.length > 0 || tonightEverywhere.some((e) => e.venueId === venue.id);
  const directions = `https://maps.google.com/?q=${encodeURIComponent(
    `${venue.name} ${venue.address || `${venue.latitude},${venue.longitude}`}`,
  )}`;

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      {checkIn.ui}
      <PageHeader title={venue.name} subtitle={typeLabel(venue.venueType)} />

      {/* Hero banner */}
      <div
        style={{
          position: "relative",
          height: 160,
          background: "linear-gradient(135deg, #22d3ee22, rgba(251,244,227,0.9))",
          borderBottom: "1px solid #22d3ee30",
          display: "flex",
          alignItems: "flex-end",
          padding: "0 1rem 16px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.04,
            backgroundImage:
              "repeating-linear-gradient(45deg,rgba(36,28,43,0.08) 0,rgba(36,28,43,0.08) 1px,transparent 0,transparent 50%)",
            backgroundSize: "20px 20px",
          }}
        />
        <div style={{ position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <span style={{ fontSize: "2rem" }}>
              <VenueGlyph type={venue.venueType} />
            </span>
            <div>
              <h2
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 900,
                  color: "#241c2b",
                  fontSize: "1.5rem",
                  margin: 0,
                  lineHeight: 1.1,
                }}
              >
                {venue.name}
              </h2>
              {venue.address && (
                <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>📍 {venue.address}</p>
              )}
              {venue.owner && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    color: "#241c2b",
                    fontSize: "12px",
                    margin: "4px 0 0",
                  }}
                >
                  <FriendAvatar player={venue.owner} size={18} />
                  Run by <strong style={{ color: "#241c2b" }}>{venue.owner.playerName}</strong>
                </div>
              )}
            </div>
          </div>
          {(liveTonight || venue.myCheckIns >= REGULAR_VISITS) && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {liveTonight && (
                <span
                  style={{
                    background: "rgba(242,209,132,0.2)",
                    border: "1px solid rgba(242,209,132,0.4)",
                    borderRadius: 999,
                    padding: "3px 10px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#8a6410",
                  }}
                >
                  🔥 Live Tonight
                </span>
              )}
              {venue.myCheckIns >= REGULAR_VISITS && (
                <span
                  style={{
                    background: "rgba(156,198,230,0.15)",
                    border: "1px solid rgba(156,198,230,0.3)",
                    borderRadius: 999,
                    padding: "3px 10px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#2f6584",
                  }}
                >
                  ⭐ Regular
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ padding: "1rem" }}>
        {venue.hidden && (
          <p
            role="status"
            style={{
              background: "rgba(242,178,166,0.15)",
              border: "1px solid rgba(242,178,166,0.4)",
              borderRadius: "0.75rem",
              padding: "10px 14px",
              color: "#a83a2a",
              fontSize: "13px",
              margin: "0 0 14px",
            }}
          >
            This venue is hidden from the map. Only admins can see this page.
          </p>
        )}
        <HoursCard venue={venue} />

        <VenueTonight
          events={tonight}
          footer={
            // Check-ins open while a show is on here (doors to end).
            venue.showOnNow && (
              <button
                type="button"
                onClick={() => checkIn.startScan({ id: venue.id, name: venue.name })}
                style={{
                  width: "100%",
                  padding: "14px",
                  background: "linear-gradient(135deg,#b9a6e3,#eea6bd)",
                  border: "none",
                  borderRadius: "1rem",
                  color: "#241c2b",
                  fontWeight: 800,
                  fontSize: "14px",
                  cursor: "pointer",
                  fontFamily: "'Space Mono', monospace",
                  boxShadow: "0 8px 24px rgba(185,166,227,0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                📷 I&apos;m Here — Check In · +{venue.points} pts
              </button>
            )
          }
        />
        <VisitHistory visits={venue.myCheckIns} />
        <VenueUpcoming events={later} />
        <NearbyTonight venue={venue} tonight={tonightEverywhere} />
        <VenueBooking venue={venue} email={meData?.me?.email ?? ""} />

        {/* Get there */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <a
            href={directions}
            target="_blank"
            rel="noreferrer"
            style={{
              padding: "13px",
              background: "rgba(251,244,227,0.9)",
              border: "1px solid rgba(156,198,230,0.2)",
              borderRadius: "1rem",
              color: "#2f6584",
              fontWeight: 700,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              textDecoration: "none",
            }}
          >
            🗺️ Get Directions
          </a>
          <Link
            href={`/?venue=${encodeURIComponent(venue.id)}`}
            style={{
              padding: "13px",
              background: "rgba(251,244,227,0.9)",
              border: "1px solid rgba(185,166,227,0.3)",
              borderRadius: "1rem",
              color: "#5a4a94",
              fontWeight: 700,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              textDecoration: "none",
            }}
          >
            📌 Show on Map
          </Link>
          {venue.phone && (
            <a
              href={`tel:${venue.phone}`}
              style={{
                padding: "13px",
                background: "rgba(251,244,227,0.9)",
                border: "1px solid rgba(36,28,43,0.1)",
                borderRadius: "1rem",
                color: "#241c2b",
                fontWeight: 700,
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                textDecoration: "none",
              }}
            >
              📞 Call Venue
            </a>
          )}
        </div>

        {/* The venue's manager and admins: the printable check-in QR code */}
        {venue.canManage && (
          <Link
            href={`/venue/${venue.id}/qr`}
            style={{
              marginTop: 10,
              padding: "13px",
              background: "rgba(185,166,227,0.1)",
              border: "1px solid rgba(185,166,227,0.3)",
              borderRadius: "1rem",
              color: "#5a4a94",
              fontWeight: 700,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              textDecoration: "none",
            }}
          >
            📷 Venue QR Code
          </Link>
        )}
        {meData?.me?.isAdmin && <AdminVenueTools venue={venue} />}
      </div>
    </div>
  );
}
