"use client";

import { useQuery } from "@apollo/client/react";
import { useMemo, useState } from "react";
import { CHECKED_IN_TODAY_QUERY } from "@/client/operations";
import { GPS_MAX_ACCURACY_M, GPS_POINTS, GPS_RADIUS_M } from "@/lib/check-ins";
import { distanceMeters, type MapVenue } from "@/lib/venues";
import type { Fix } from "./geolocation";
import type { CheckInVenue } from "./use-check-in";

// The map's "You're nearby" card, carried over from the old GPSCheckIn.jsx: when the player is
// within 100 m of a venue they haven't checked in at today, offer a location check-in there.

export function NearbyCheckIn({
  fix,
  venues,
  onCheckIn,
  hidden = false,
}: {
  fix: Fix | null;
  venues: MapVenue[] | null;
  onCheckIn: (venue: CheckInVenue) => Promise<string | null>;
  /** Kept out of the way (while a venue's sheet is open), remembering "Not now". */
  hidden?: boolean;
}) {
  const { data } = useQuery(CHECKED_IN_TODAY_QUERY);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkedIn = data?.me?.venuesCheckedInToday;
  const nearby = useMemo(() => {
    if (!fix || !venues || !checkedIn || fix.accuracy > GPS_MAX_ACCURACY_M) return null;
    let best: { venue: MapVenue; d: number } | null = null;
    for (const venue of venues) {
      if (dismissed.includes(venue.id) || checkedIn.includes(venue.id)) continue;
      const d = distanceMeters(fix, venue);
      if (d <= GPS_RADIUS_M && (!best || d < best.d)) best = { venue, d };
    }
    return best?.venue ?? null;
  }, [fix, venues, checkedIn, dismissed]);

  if (!nearby || hidden) return null;

  const checkIn = async () => {
    if (checking) return;
    setChecking(true);
    setError(null);
    const problem = await onCheckIn({ id: nearby.id, name: nearby.name });
    setChecking(false);
    if (problem) setError(problem);
  };

  const dismiss = () => {
    setDismissed((d) => [...d, nearby.id]);
    setError(null);
  };

  return (
    <section
      aria-label={`You're near ${nearby.name}`}
      className="bf-slide-up"
      style={{
        position: "absolute",
        bottom: 160,
        left: 12,
        right: 12,
        maxWidth: 480,
        margin: "0 auto",
        zIndex: 50,
        background: "rgba(8,8,24,0.97)",
        border: "1px solid rgba(34,211,238,0.4)",
        borderRadius: "1.5rem",
        padding: "16px",
        boxShadow: "0 8px 40px rgba(0,0,0,0.7), 0 0 0 1px rgba(34,211,238,0.1)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          aria-hidden="true"
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.5rem",
            flexShrink: 0,
          }}
        >
          📍
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: "10px",
              fontWeight: 700,
              letterSpacing: "0.1em",
              margin: "0 0 2px",
            }}
          >
            YOU&apos;RE NEARBY
          </p>
          <p
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "15px",
              margin: "0 0 2px",
            }}
          >
            {nearby.name}
          </p>
          <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
            Tap to check in · +{GPS_POINTS} pts
          </p>
        </div>
      </div>
      {error && (
        <p
          role="alert"
          style={{ color: "#fca5a5", fontSize: "12px", fontWeight: 600, margin: "10px 0 0" }}
        >
          {error}
        </p>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={checkIn}
          disabled={checking}
          style={{
            flex: 2,
            padding: "11px",
            background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
            border: "none",
            borderRadius: "1rem",
            color: "white",
            fontWeight: 800,
            fontSize: "13px",
            cursor: "pointer",
            fontFamily: "Poppins,sans-serif",
            boxShadow: "0 4px 16px rgba(34,211,238,0.3)",
            opacity: checking ? 0.7 : 1,
          }}
        >
          {checking ? "Checking in..." : "✓ Check In Here"}
        </button>
        <button
          type="button"
          onClick={dismiss}
          style={{
            flex: 1,
            padding: "11px",
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "1rem",
            color: "rgba(255,255,255,0.5)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
