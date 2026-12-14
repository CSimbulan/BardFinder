"use client";

import { useQuery } from "@apollo/client/react";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NearbyTonight, VenueTonight, VenueUpcoming } from "@/client/events/VenueShows";
import { isTonight } from "@/client/events/shared";
import { useOpenStatus } from "@/client/hooks/use-open-status";
import { EVENTS_TODAY_QUERY, ME_QUERY, VENUE_QUERY } from "@/client/operations";
import { useCheckIn } from "@/client/points/use-check-in";
import { AdminVenueTools, VenueBooking } from "@/client/venues/VenueBooking";
import { MenuButton } from "./MenuButton";
import { PageHeader } from "./PageHeader";
import { VenueHero } from "./VenueHero";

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
        border: "2px solid #241c2b",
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
          background: "#9cc6e6",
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
        // Solid: on wide screens its top sits over the sky band's bottom edge.
        background: "#fbf4e3",
        border: "2px solid #241c2b",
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
                background: "#fbf4e3",
                border: "2px solid #241c2b",
                borderRadius: "0.75rem",
                color: "#241c2b",
                fontWeight: 700,
                fontSize: "12px",
                textDecoration: "none",
              }}
            >
              Website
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
  const router = useRouter();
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
  const directions = `https://maps.google.com/?q=${encodeURIComponent(
    `${venue.name} ${venue.address || `${venue.latitude},${venue.longitude}`}`,
  )}`;

  return (
    <div className="page-enter" style={{ position: "relative", paddingBottom: "6rem" }}>
      {checkIn.ui}
      {/* The sky across the whole page, with ☰ and Back on it like a page header's. */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 300,
          background: "#a9c8e2",
          borderBottom: "3px solid #241c2b",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 20,
          left: 14,
          zIndex: 2,
          display: "flex",
          gap: 10,
        }}
      >
        <MenuButton />
        <button
          type="button"
          aria-label="Back"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          className="h-stk"
          style={{
            width: 52,
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#241c2b",
            padding: 0,
          }}
        >
          <ChevronLeft size={24} strokeWidth={2.6} aria-hidden />
        </button>
      </div>
      {/* One column on phones; on wide screens the ticket on the left, the rest on the right. */}
      <div className="bf-venue">
        <div>
          <VenueHero
            venue={venue}
            event={tonight[0] ?? later[0] ?? null}
            playing={Boolean(venue.showOnNow)}
            directions={directions}
            checkInButton={
              // Check-ins open while a show is on here (doors to end).
              venue.showOnNow && (
                <button
                  type="button"
                  className="h-btn h-btn--lilac"
                  onClick={() => checkIn.startScan({ id: venue.id, name: venue.name })}
                >
                  I&apos;m Here — Check In · +{venue.points} pts
                </button>
              )
            }
          />
        </div>

        <div className="bf-venue__main">
          {venue.hidden && (
            <p
              role="status"
              style={{
                background: "rgba(242,178,166,0.15)",
                border: "2px solid #241c2b",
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

          <VenueTonight events={tonight} />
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
                border: "2px solid #241c2b",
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
              Get Directions
            </a>
            <Link
              href={`/?venue=${encodeURIComponent(venue.id)}`}
              style={{
                padding: "13px",
                background: "rgba(251,244,227,0.9)",
                border: "2px solid #241c2b",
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
              Show on Map
            </Link>
            {venue.phone && (
              <a
                href={`tel:${venue.phone}`}
                style={{
                  padding: "13px",
                  background: "rgba(251,244,227,0.9)",
                  border: "2px solid #241c2b",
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
                Call Venue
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
                border: "2px solid #241c2b",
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
              Venue QR Code
            </Link>
          )}
          {meData?.me?.isAdmin && <AdminVenueTools venue={venue} />}
        </div>
      </div>
    </div>
  );
}
