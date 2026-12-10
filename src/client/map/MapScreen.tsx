"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { gearFor } from "@/client/avatar/draw";
import { BuskerPost } from "@/client/buskers/BuskerPost";
import { BuskerSheet } from "@/client/buskers/BuskerSheet";
import { Tutorial } from "@/client/components/Tutorial";
import { mainGenre } from "@/client/events/shared";
import {
  BUSKER_PINS_QUERY,
  EVENTS_TODAY_QUERY,
  FINISH_TUTORIAL,
  ME_QUERY,
  SHARE_LOCATION_QUERY,
  SHARED_LOCATIONS_QUERY,
  UPDATE_SHARED_LOCATION,
} from "@/client/operations";
import type { Fix } from "@/client/points/geolocation";
import { NearbyCheckIn } from "@/client/points/NearbyCheckIn";
import { useCheckIn } from "@/client/points/use-check-in";
import { BUSKER_POLL_MS } from "@/lib/buskers";
import { genreLabel } from "@/lib/character";
import { LOCATION_SEND_MS } from "@/lib/location-sharing";
import { EVENT_GENRES, showIsOn, showTime } from "@/lib/events";
import type { MapVenue } from "@/lib/venues";
import { BottomSheet } from "./BottomSheet";
import { useMapVenues } from "./use-map-venues";
import { InboxBell } from "@/client/inbox/InboxBell";
import type { LatLng, MapControls, MapPlayer } from "./VenueMap";

// The map page, carried over from the old app's Map.jsx, with the genre filter, "Live Now" and
// check-ins (the CHECK IN button, the sheet's Check In and the "You're nearby" card). The busker
// button comes back with buskers. Panels over the map are solid
// instead of blurred (blur is slow in Firefox without a graphics card), slightly more opaque.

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
  background = "rgba(15,15,40,0.9)",
  border = "rgba(255,255,255,0.15)",
  pressed,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
  glow?: string;
  size?: number;
  background?: string;
  border?: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background,
        border: `2px solid ${border}`,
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
  // Buskers come and go, so they're checked every 45 s while the page is in view.
  const { data: buskerData } = useQuery(BUSKER_PINS_QUERY, {
    pollInterval: BUSKER_POLL_MS,
    skipPollAttempt: () => document.hidden,
  });
  const buskers = useMemo(() => buskerData?.buskerPins ?? [], [buskerData]);
  const [showBuskerPost, setShowBuskerPost] = useState(false);
  const [buskerId, setBuskerId] = useState<string | null>(null);
  const selectedBusker = buskers.find((b) => b.id === buskerId) ?? null;
  const profile = meData?.me?.profile;
  const router = useRouter();
  // The welcome tutorial, until they finish or skip it once (the account remembers).
  const [finishTutorial] = useMutation(FINISH_TUTORIAL);
  const [tutorialDone, setTutorialDone] = useState(false);

  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  // The same position with its accuracy, for the "You're nearby" card.
  const [fix, setFix] = useState<Fix | null>(null);
  const [bearing, setBearing] = useState(0);
  const [isOverview, setIsOverview] = useState(false);
  const [selected, setSelected] = useState<MapVenue | null>(null);
  const [showGenres, setShowGenres] = useState(false);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [showEvents, setShowEvents] = useState(false);
  const controls = useRef<MapControls | null>(null);
  const checkIn = useCheckIn({ venues });

  // Sharing your location (Settings, off by default): while it's on, send where you are about
  // once a minute. Friends sharing theirs show on the map either way.
  const { data: shareData } = useQuery(SHARE_LOCATION_QUERY);
  const sharing = shareData?.shareLocation ?? false;
  const [sendLocation] = useMutation(UPDATE_SHARED_LOCATION);
  const { data: sharedData } = useQuery(SHARED_LOCATIONS_QUERY, {
    pollInterval: LOCATION_SEND_MS,
  });
  const friendsHere = useMemo(() => sharedData?.sharedLocations ?? [], [sharedData]);
  useEffect(() => {
    if (!sharing || !navigator.geolocation) return;
    const send = () =>
      navigator.geolocation.getCurrentPosition(
        (p) =>
          void sendLocation({
            variables: { latitude: p.coords.latitude, longitude: p.coords.longitude },
          }).catch(() => {}),
        () => {},
      );
    send();
    const timer = setInterval(send, LOCATION_SEND_MS);
    return () => clearInterval(timer);
  }, [sharing, sendLocation]);

  // Where the player is, for the dot and the locate button. Kept in this page; sent only while
  // they share their location (above).
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setUserLocation([p.coords.latitude, p.coords.longitude]);
        setFix({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy,
        });
      },
      () => {},
    );
  }, []);

  const todayEvents = useMemo(() => todayData?.eventsToday ?? [], [todayData]);
  const liveVenueIds = useMemo(() => new Set(todayEvents.map((e) => e.venueId)), [todayEvents]);
  // Venues with a show on right now (doors to end): only these take check-ins.
  const onNowVenues = useMemo(() => {
    const ids = new Set(
      todayEvents
        .filter(
          (e) =>
            e.status === "ACTIVE" &&
            showIsOn({
              startsAt: new Date(e.startsAt),
              doorsAt: e.doorsAt ? new Date(e.doorsAt) : null,
              endsAt: e.endsAt ? new Date(e.endsAt) : null,
            }),
        )
        .map((e) => e.venue.id),
    );
    return venues?.filter((v) => ids.has(v.id)) ?? null;
  }, [todayEvents, venues]);
  // The genres playing tonight, in the usual order (any others after).
  const allGenres = useMemo(() => {
    const tonight = new Set(todayEvents.flatMap((e) => e.genres));
    return [
      ...EVENT_GENRES.filter((g) => tonight.has(g)),
      ...[...tonight].filter((g) => !(EVENT_GENRES as readonly string[]).includes(g)).sort(),
    ];
  }, [todayEvents]);
  // With genres picked, only venues with a show in one of them tonight.
  const genreKey = selectedGenres.join(",");
  const filteredVenues = useMemo(() => {
    if (!venues || genreKey === "") return venues;
    const picked = genreKey.split(",");
    const ids = new Set(
      todayEvents.filter((e) => e.genres.some((g) => picked.includes(g))).map((e) => e.venueId),
    );
    return venues.filter((v) => ids.has(v.id));
  }, [venues, todayEvents, genreKey]);
  const toggleGenre = (g: string) =>
    setSelectedGenres((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));
  const openVenue = (venueId: string) => {
    const venue = venues?.find((v) => v.id === venueId);
    if (venue) {
      setShowEvents(false);
      setSelected(venue);
    }
  };
  // Show on Map from a venue's page: /?venue=<id> centres on it and opens its card, once.
  const focused = useRef(false);
  useEffect(() => {
    if (focused.current || !venues) return;
    const id = new URLSearchParams(window.location.search).get("venue");
    if (!id) return;
    focused.current = true;
    const venue = venues.find((v) => v.id === id);
    if (!venue) return;
    // The map may still be loading: try until its controls are there.
    let tries = 0;
    const timer = window.setInterval(() => {
      if (controls.current || ++tries > 40) {
        setSelected(venue);
        controls.current?.focus([venue.latitude, venue.longitude]);
        window.clearInterval(timer);
      }
    }, 100);
    window.history.replaceState(null, "", "/");
    return () => window.clearInterval(timer);
  }, [venues]);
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
      {selected && (
        <BottomSheet
          venue={selected}
          onClose={() => setSelected(null)}
          onCheckIn={() => {
            setSelected(null);
            checkIn.startScan({ id: selected.id, name: selected.name });
          }}
        />
      )}
      <NearbyCheckIn
        fix={fix}
        venues={onNowVenues}
        onCheckIn={checkIn.checkInHere}
        hidden={selected !== null}
      />
      {checkIn.ui}

      {/* Full screen map */}
      <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
        {filteredVenues && (
          <VenueMap
            venues={filteredVenues}
            liveVenueIds={liveVenueIds}
            userLocation={userLocation}
            player={player}
            onSelect={setSelected}
            buskers={buskers}
            friends={friendsHere.map((f) => ({
              id: f.player.id,
              name: f.player.playerName,
              latitude: f.latitude,
              longitude: f.longitude,
            }))}
            onSelectBusker={(b) => setBuskerId(b.id)}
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

      {/* Player HUD top left, with the Inbox */}
      <div
        style={{
          position: "absolute",
          top,
          left: 16,
          zIndex: 20,
          display: "flex",
          gap: 8,
          alignItems: "flex-start",
        }}
      >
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
        <InboxBell />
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
        <Fab onClick={() => router.push("/search")} label="Search" glow="rgba(34,211,238,0.3)">
          <span style={{ fontSize: 20 }}>🔍</span>
        </Fab>
      </div>

      <Tutorial
        open={profile?.tutorialSeen === false && !tutorialDone}
        onDone={() => {
          setTutorialDone(true);
          // If saving fails it shows again next time, which is harmless.
          finishTutorial().catch(() => {});
        }}
      />

      <BuskerPost
        open={showBuskerPost}
        playerName={profile?.playerName ?? ""}
        onClose={() => setShowBuskerPost(false)}
      />
      <BuskerSheet
        pin={selectedBusker}
        isAdmin={meData?.me?.isAdmin ?? false}
        onClose={() => setBuskerId(null)}
      />

      {/* Bottom right: buskers, and check in (scan a venue's QR code, or use your location) */}
      <div style={{ position: "absolute", bottom: 100, right: 16, zIndex: 20 }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
          <Fab
            onClick={() => setShowBuskerPost(true)}
            label="Live Music Nearby"
            glow="rgba(251,191,36,0.5)"
            background="linear-gradient(135deg,#fbbf24,#f59e0b)"
            size={52}
          >
            🎵
          </Fab>
        </div>
        <button
          type="button"
          onClick={() => checkIn.startScan()}
          aria-label="Check In"
          title="Check In"
          className="bf-qr-pulse"
          style={{
            width: 60,
            height: 60,
            borderRadius: "50%",
            background: "linear-gradient(135deg,#a855f7,#ec4899)",
            border: "3px solid rgba(255,255,255,0.2)",
            boxShadow: "0 0 0 4px rgba(168,85,247,0.2), 0 8px 24px rgba(168,85,247,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            fontSize: 26,
          }}
        >
          📷
        </button>
        <div
          aria-hidden
          style={{
            textAlign: "center",
            marginTop: 4,
            fontSize: "9px",
            fontWeight: 700,
            color: "rgba(255,255,255,0.5)",
            letterSpacing: "0.05em",
          }}
        >
          CHECK IN
        </div>
      </div>

      {/* Bottom left: Genre filter */}
      <div style={{ position: "absolute", bottom: 100, left: 16, zIndex: 20 }}>
        <Fab
          onClick={() => setShowGenres(!showGenres)}
          label="Filter by Genre"
          pressed={showGenres || selectedGenres.length > 0}
          glow={showGenres ? "rgba(34,211,238,0.5)" : undefined}
          background={
            showGenres || selectedGenres.length > 0
              ? "linear-gradient(135deg,#22d3ee,#3b82f6)"
              : "rgba(15,15,40,0.9)"
          }
          border={showGenres ? "rgba(34,211,238,0.5)" : "rgba(255,255,255,0.15)"}
          size={52}
        >
          🎸
        </Fab>
        <div
          aria-hidden
          style={{
            textAlign: "center",
            marginTop: 4,
            fontSize: "9px",
            fontWeight: 700,
            color: "rgba(255,255,255,0.5)",
            letterSpacing: "0.05em",
          }}
        >
          GENRE
        </div>
        {showGenres && (
          <div
            style={{
              position: "absolute",
              bottom: 64,
              left: 0,
              background: "rgba(10,10,30,0.96)",
              border: "1px solid rgba(34,211,238,0.3)",
              borderRadius: "1rem",
              padding: "10px",
              width: 180,
              maxHeight: 260,
              overflowY: "auto",
              boxShadow: "0 -8px 32px rgba(0,0,0,0.5)",
            }}
          >
            <p
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: "10px",
                fontWeight: 700,
                margin: "0 0 8px",
                letterSpacing: "0.1em",
              }}
            >
              FILTER BY GENRE
            </p>
            {allGenres.length === 0 && (
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px", margin: 0 }}>
                No shows tonight yet.
              </p>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {allGenres.map((g) => {
                const on = selectedGenres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleGenre(g)}
                    style={{
                      borderRadius: 999,
                      padding: "3px 8px",
                      fontSize: "10px",
                      fontWeight: 700,
                      border: "1px solid",
                      background: on
                        ? "linear-gradient(135deg,#22d3ee,#3b82f6)"
                        : "rgba(255,255,255,0.05)",
                      color: on ? "white" : "rgba(255,255,255,0.5)",
                      borderColor: on ? "#22d3ee" : "rgba(255,255,255,0.1)",
                      cursor: "pointer",
                      textTransform: "capitalize",
                    }}
                  >
                    {genreLabel(g)}
                  </button>
                );
              })}
            </div>
            {selectedGenres.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedGenres([])}
                style={{
                  marginTop: 8,
                  width: "100%",
                  background: "rgba(239,68,68,0.2)",
                  border: "1px solid rgba(239,68,68,0.3)",
                  borderRadius: 999,
                  color: "#fca5a5",
                  fontSize: "10px",
                  fontWeight: 700,
                  padding: "4px",
                  cursor: "pointer",
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Center bottom: Overview + Live Now */}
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
        {todayEvents.length > 0 && (
          <button
            type="button"
            aria-expanded={showEvents}
            aria-controls="bf-live-now"
            onClick={() => setShowEvents(!showEvents)}
            style={{
              background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
              border: "2px solid rgba(255,255,255,0.3)",
              borderRadius: 999,
              padding: "8px 18px",
              color: "white",
              fontWeight: 800,
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              boxShadow: "0 0 0 3px rgba(251,191,36,0.2), 0 8px 20px rgba(251,191,36,0.4)",
              fontFamily: "Poppins,sans-serif",
              whiteSpace: "nowrap",
            }}
          >
            🎵 {todayEvents.length} Live Now {showEvents ? "▲" : "▼"}
          </button>
        )}
        {showEvents && (
          <div
            id="bf-live-now"
            style={{
              position: "absolute",
              bottom: 90,
              left: "50%",
              transform: "translateX(-50%)",
              background: "rgba(10,10,30,0.96)",
              border: "1px solid rgba(251,191,36,0.3)",
              borderRadius: "1rem",
              padding: "12px",
              width: 280,
              maxWidth: "calc(100vw - 2rem)",
              maxHeight: 240,
              overflowY: "auto",
              boxShadow: "0 -8px 32px rgba(0,0,0,0.6)",
            }}
          >
            {todayEvents.map((e) => {
              const genre = mainGenre(e);
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => openVenue(e.venueId)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    padding: "8px",
                    borderRadius: "0.75rem",
                    marginBottom: 6,
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p
                      style={{
                        fontWeight: 700,
                        color: "white",
                        margin: 0,
                        fontSize: "12px",
                        fontFamily: "Poppins,sans-serif",
                      }}
                    >
                      {e.artistName}
                    </p>
                    <p style={{ color: "rgba(255,255,255,0.4)", margin: 0, fontSize: "10px" }}>
                      {e.venue.name} · {showTime(e.startsAt)}
                    </p>
                  </div>
                  {genre && (
                    <span
                      style={{
                        background: "rgba(34,211,238,0.15)",
                        border: "1px solid rgba(34,211,238,0.3)",
                        borderRadius: 999,
                        padding: "2px 8px",
                        fontSize: "10px",
                        color: "#22d3ee",
                        fontWeight: 700,
                        textTransform: "capitalize",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {genreLabel(genre)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
