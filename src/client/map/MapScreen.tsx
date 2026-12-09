"use client";

import { useQuery } from "@apollo/client/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { gearFor } from "@/client/avatar/draw";
import { EVENTS_TODAY_QUERY, ME_QUERY } from "@/client/operations";
import type { MapVenue } from "@/lib/venues";
import { BottomSheet } from "./BottomSheet";
import { useMapVenues } from "./use-map-venues";
import type { LatLng, MapControls, MapPlayer } from "./VenueMap";

// The map page, carried over from the old app's Map.jsx. Check-in, the busker button, the genre
// filter and "Live Now" come back in later milestones. Panels over the map are solid instead of
// blurred (blur is slow in Firefox without a graphics card), slightly more opaque to match.

const VenueMap = dynamic(() => import("./VenueMap"), {
  ssr: false,
  loading: () => <div style={{ position: "absolute", inset: 0, background: "#0a0a1e" }} />,
});

function Fab({
  onClick,
  label,
  children,
  glow,
  size = 48,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
  glow?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: "rgba(15,15,40,0.9)",
        border: "2px solid rgba(255,255,255,0.15)",
        boxShadow: glow
          ? `0 0 0 1px rgba(255,255,255,0.1), 0 4px 20px ${glow}`
          : "0 4px 16px rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        fontSize: size * 0.38,
        transition: "all 0.2s",
      }}
    >
      {children}
    </button>
  );
}

export function MapScreen({ banner }: { banner?: ReactNode }) {
  const { data: meData } = useQuery(ME_QUERY);
  const { data: todayData } = useQuery(EVENTS_TODAY_QUERY);
  const { venues, failed } = useMapVenues();
  const profile = meData?.me?.profile;

  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [bearing, setBearing] = useState(0);
  const [isOverview, setIsOverview] = useState(false);
  const [selected, setSelected] = useState<MapVenue | null>(null);
  const controls = useRef<MapControls | null>(null);

  // Where the player is, for the dot and the locate button. Only kept in this page, never sent.
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setUserLocation([p.coords.latitude, p.coords.longitude]),
      () => {},
    );
  }, []);

  const liveVenueIds = useMemo(
    () => new Set((todayData?.eventsToday ?? []).map((e) => e.venueId)),
    [todayData],
  );
  const onBearing = useCallback((degrees: number) => setBearing(degrees), []);
  const player = useMemo<MapPlayer | null>(
    () =>
      profile?.character
        ? { look: profile.character, gear: gearFor(profile.equipped), name: profile.playerName }
        : null,
    [profile],
  );

  const toggleOverview = () => {
    const next = !isOverview;
    setIsOverview(next);
    controls.current?.overview(next);
  };

  // The banner (confirm your email) sits above everything; the panels move down to make room.
  const top = banner ? 60 : 16;

  return (
    // Pinned to the window (under the nav), so the page never scrolls and phones' address bars
    // don't push the map's bottom edge off screen, as 100vh did.
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#0a0a1e" }}>
      {selected && <BottomSheet venue={selected} onClose={() => setSelected(null)} />}

      {/* Full screen map */}
      <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
        {venues && (
          <VenueMap
            venues={venues}
            liveVenueIds={liveVenueIds}
            userLocation={userLocation}
            player={player}
            onSelect={setSelected}
            onBearing={onBearing}
            controlsRef={controls}
          />
        )}
      </div>

      {/* Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 5,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse at center, transparent 50%, rgba(10,10,30,0.6) 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 140,
          zIndex: 5,
          pointerEvents: "none",
          background: "linear-gradient(180deg, rgba(10,10,30,0.7) 0%, transparent 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 180,
          zIndex: 5,
          pointerEvents: "none",
          background:
            "linear-gradient(0deg, rgba(10,10,30,1) 0%, rgba(10,10,30,0.5) 50%, transparent 100%)",
        }}
      />

      {banner && (
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 30 }}>{banner}</div>
      )}

      {failed && (
        <div
          role="alert"
          style={{
            position: "absolute",
            top: "40%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 20,
            background: "rgba(10,10,30,0.95)",
            border: "1px solid rgba(239,68,68,0.4)",
            borderRadius: "1rem",
            padding: "12px 18px",
            color: "#fca5a5",
            fontSize: "13px",
            fontWeight: 600,
            textAlign: "center",
          }}
        >
          Couldn&apos;t load the venues. Check your connection and reload the page.
        </div>
      )}

      {/* Player HUD top left */}
      <div style={{ position: "absolute", top, left: 16, zIndex: 20 }}>
        <div
          style={{
            background: "rgba(10,10,30,0.92)",
            border: "1px solid rgba(34,211,238,0.3)",
            borderRadius: "1.25rem",
            padding: "10px 14px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            boxShadow: "0 0 0 1px rgba(34,211,238,0.1), 0 8px 32px rgba(0,0,0,0.5)",
            maxWidth: "55vw",
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: "linear-gradient(135deg,#1e3a5f,#1e40af)",
              border: "2px solid rgba(34,211,238,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.4rem",
              flexShrink: 0,
              position: "relative",
              boxShadow: "0 0 12px rgba(34,211,238,0.3)",
            }}
          >
            🎵
            <div
              title="Level"
              style={{
                position: "absolute",
                top: -4,
                right: -4,
                width: 18,
                height: 18,
                background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
                borderRadius: "50%",
                border: "2px solid rgba(10,10,30,0.9)",
                fontSize: "9px",
                fontWeight: 800,
                color: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {profile?.level ?? 1}
            </div>
          </div>
          <div>
            <div
              style={{
                fontWeight: 800,
                fontSize: "0.9rem",
                color: "white",
                fontFamily: "Poppins,sans-serif",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                maxWidth: 120,
              }}
            >
              {profile?.playerName || "Music Fan"}
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 3 }}>
              <div
                title="Points"
                style={{
                  background: "linear-gradient(90deg,#fbbf24,#f59e0b)",
                  borderRadius: 999,
                  padding: "1px 8px",
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "white",
                }}
              >
                ⭐ {profile?.points ?? 0}
              </div>
              <div
                title="Coins"
                style={{
                  background: "rgba(168,85,247,0.3)",
                  border: "1px solid rgba(168,85,247,0.5)",
                  borderRadius: 999,
                  padding: "1px 8px",
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#d8b4fe",
                }}
              >
                💎 {profile?.coins ?? 0}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Toronto badge: centred at the top, or under the player panel on narrow screens
          (bf-city-badge in globals.css) */}
      <div
        className="bf-city-badge"
        style={{
          ["--bf-top" as string]: `${top}px`,
          position: "absolute",
          background: "rgba(10,10,30,0.9)",
          color: "rgba(255,255,255,0.6)",
          borderRadius: 999,
          padding: "4px 14px",
          fontSize: "10px",
          fontWeight: 700,
          border: "1px solid rgba(255,255,255,0.1)",
          zIndex: 20,
          whiteSpace: "nowrap",
          letterSpacing: "0.1em",
        }}
      >
        📍 TORONTO · MORE CITIES SOON
      </div>

      {/* Map data credits (required by the OpenStreetMap licence and Stadia Maps) */}
      <div
        style={{
          position: "absolute",
          top: top + 114,
          right: 12,
          zIndex: 20,
          textAlign: "right",
          fontSize: "9px",
          lineHeight: 1.4,
          color: "rgba(255,255,255,0.4)",
          textShadow: "0 1px 2px rgba(0,0,0,0.8)",
        }}
      >
        ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          style={{ color: "inherit" }}
        >
          OpenStreetMap
        </a>
        <br />©{" "}
        <a
          href="https://stadiamaps.com/"
          target="_blank"
          rel="noreferrer"
          style={{ color: "inherit" }}
        >
          Stadia Maps
        </a>
      </div>

      {/* Top right buttons */}
      <div
        style={{
          position: "absolute",
          top,
          right: 16,
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <Fab
          onClick={() => controls.current?.reset()}
          label="Face North"
          glow="rgba(34,211,238,0.4)"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 32 32"
            aria-hidden="true"
            style={{ transform: `rotate(${-bearing}deg)`, transition: "transform 0.15s" }}
          >
            <circle
              cx="16"
              cy="16"
              r="14"
              fill="rgba(255,255,255,0.05)"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="1"
            />
            <polygon points="16,3 18.5,16 16,13 13.5,16" fill="#ef4444" />
            <polygon points="16,29 18.5,16 16,19 13.5,16" fill="rgba(255,255,255,0.4)" />
            <text
              x="16"
              y="10"
              textAnchor="middle"
              fontSize="5"
              fill="#ef4444"
              fontWeight="bold"
              fontFamily="sans-serif"
            >
              N
            </text>
          </svg>
        </Fab>
        <Fab
          onClick={() => controls.current?.reset()}
          label="My Location"
          glow="rgba(34,211,238,0.3)"
        >
          <span style={{ fontSize: 20 }}>📍</span>
        </Fab>
      </div>

      {/* Center bottom: Overview */}
      <div
        style={{
          position: "absolute",
          bottom: 100,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
        }}
      >
        <button
          type="button"
          onClick={toggleOverview}
          aria-pressed={isOverview}
          style={{
            background: isOverview
              ? "linear-gradient(135deg,#22d3ee,#3b82f6)"
              : "rgba(10,10,30,0.9)",
            border: `2px solid ${isOverview ? "rgba(34,211,238,0.6)" : "rgba(255,255,255,0.15)"}`,
            borderRadius: 999,
            padding: "6px 16px",
            color: isOverview ? "white" : "rgba(255,255,255,0.6)",
            fontWeight: 700,
            fontSize: "11px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
            boxShadow: isOverview
              ? "0 0 0 3px rgba(34,211,238,0.2), 0 4px 16px rgba(34,211,238,0.3)"
              : "0 4px 16px rgba(0,0,0,0.3)",
            letterSpacing: "0.05em",
            fontFamily: "Poppins,sans-serif",
            transition: "all 0.3s",
          }}
        >
          {isOverview ? "🔍 STREET VIEW" : "🗺️ OVERVIEW"}
        </button>
      </div>
    </div>
  );
}
