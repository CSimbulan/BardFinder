"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import {
  Compass,
  Guitar,
  LocateFixed,
  Map as MapIcon,
  Mic,
  Music,
  Search,
  ZoomIn,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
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
  LOCATION_SHARING_QUERY,
  SET_SHARE_LOCATION,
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
import { BottomSheet, SHEET_OPEN_HEIGHT } from "./BottomSheet";
import { SharingBanner } from "./SharingBanner";
import { useMapVenues } from "./use-map-venues";
import { InboxBell } from "@/client/inbox/InboxBell";
import type { LatLng, MapControls, MapPlayer } from "./VenueMap";

// The map page in the H style: the BARDFINDER wordmark centred at the top with how many venues
// have a show tonight, square sticker buttons down the right, the player card bottom left and a
// MAP / LIST toggle bottom right, with the genre filter, Live Now and buskers above them. The
// nav's SCAN button opens the check-in scanner here (/?scan=1).

const VenueMap = dynamic(() => import("./VenueMap"), {
  ssr: false,
  loading: () => <div style={{ position: "absolute", inset: 0, background: "#fbf4e3" }} />,
});

function Fab({
  onClick,
  label,
  children,
  size = 48,
  background = "#fbf4e3",
  pressed,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
  size?: number;
  background?: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="h-stk"
      style={{
        width: size,
        height: size,
        padding: 0,
        background,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

/** The little round bard face on the player card. */
function MiniBard() {
  return (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="18" fill="#b9a6e3" stroke="#241c2b" strokeWidth="2.5" />
      <circle cx="20" cy="19" r="8" fill="#ecc9b0" stroke="#241c2b" strokeWidth="2" />
      <path
        d="M11.5 17 C 12 8 28 8 28.5 17 Z"
        fill="#a6d9b9"
        stroke="#241c2b"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9 35 C 11 27 29 27 31 35" fill="#9cc6e6" stroke="#241c2b" strokeWidth="2" />
    </svg>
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

  // Sharing your location (Settings, off by default, for 15 to 60 minutes): while it's on, send
  // where you are about once a minute, and stop when the timer runs out. Friends sharing theirs
  // with you show on the map either way.
  const { data: shareData, refetch: refetchSharing } = useQuery(LOCATION_SHARING_QUERY);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const shareUntil = shareData?.locationSharing.until
    ? new Date(shareData.locationSharing.until)
    : null;
  const sharing = !!shareData?.locationSharing.on && !!shareUntil && shareUntil.getTime() > now;
  const [stopSharing, { loading: stopping }] = useMutation(SET_SHARE_LOCATION, {
    variables: { on: false },
    refetchQueries: [{ query: LOCATION_SHARING_QUERY }, { query: SHARE_LOCATION_QUERY }],
  });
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
          }).catch(() => void refetchSharing()),
        () => {},
      );
    send();
    const timer = setInterval(send, LOCATION_SEND_MS);
    return () => clearInterval(timer);
  }, [sharing, sendLocation, refetchSharing]);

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
    // The card opens on the first tick; the map may still be loading (slowly on some machines),
    // so wait for its controls, then glide over with the venue above the card rather than under it.
    let tries = 0;
    const timer = window.setInterval(() => {
      if (tries === 0) setSelected(venue);
      if (controls.current || ++tries > 300) {
        controls.current?.focus([venue.latitude, venue.longitude], SHEET_OPEN_HEIGHT);
        window.clearInterval(timer);
      }
    }, 100);
    window.history.replaceState(null, "", "/");
    return () => window.clearInterval(timer);
  }, [venues]);
  // The nav's SCAN button: /?scan=1 opens the check-in scanner, once.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("scan") === "1") {
      window.history.replaceState(null, "", "/");
      checkIn.startScan();
    }
    const onScan = () => checkIn.startScan();
    window.addEventListener("bf-scan", onScan);
    return () => window.removeEventListener("bf-scan", onScan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#fbf4e3" }}>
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

      {banner && (
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 30 }}>{banner}</div>
      )}

      {failed && (
        <div
          role="alert"
          className="h-stk"
          style={{
            position: "absolute",
            top: "40%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 20,
            background: "#f2b2a6",
            padding: "12px 18px",
            fontSize: "13px",
            fontWeight: 700,
            textAlign: "center",
          }}
        >
          Couldn&apos;t load the venues. Check your connection and reload the page.
        </div>
      )}

      {sharing && shareUntil && (
        <SharingBanner
          viewers={shareData!.locationSharing.viewers}
          until={shareUntil}
          now={now}
          onStop={() => void stopSharing()}
          stopping={stopping}
          top={top + 92}
        />
      )}

      {/* Top left: the Inbox */}
      <div style={{ position: "absolute", top, left: 14, zIndex: 20 }}>
        <InboxBell size={48} />
      </div>

      {/* Centre top: the wordmark and how many venues have a show tonight */}
      <div
        style={{
          position: "absolute",
          top,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          pointerEvents: "none",
        }}
      >
        <h1
          className="h-stk"
          style={{
            margin: 0,
            padding: "6px 14px",
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.02em",
          }}
        >
          BARDFINDER
        </h1>
        <span
          className="h-stk"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            padding: "3px 10px",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.12em",
            whiteSpace: "nowrap",
            background: liveVenueIds.size > 0 ? "#f2d184" : "#fbf4e3",
          }}
        >
          {liveVenueIds.size > 0 && (
            <span className="eq" aria-hidden style={{ height: 10 }}>
              <i />
              <i />
              <i />
            </span>
          )}
          TORONTO · {liveVenueIds.size} LIVE TONIGHT
        </span>
      </div>

      {/* Top right: points (to the Store), then the map buttons */}
      <div
        style={{
          position: "absolute",
          top,
          right: 14,
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 10,
        }}
      >
        <Link
          href="/store"
          aria-label={`Store, ${profile?.points ?? 0} points`}
          className="h-stk"
          style={{
            height: 48,
            padding: "0 10px",
            display: "flex",
            alignItems: "center",
            gap: 6,
            textDecoration: "none",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" fill="#f2d184" stroke="#241c2b" strokeWidth="2.2" />
            <path
              d="M12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H10"
              fill="none"
              stroke="#241c2b"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          {(profile?.points ?? 0).toLocaleString()}
        </Link>
        <Fab onClick={() => controls.current?.reset()} label="Face North">
          <Compass
            size={22}
            strokeWidth={2.2}
            aria-hidden
            style={{ transform: `rotate(${-bearing - 45}deg)`, transition: "transform 0.15s" }}
          />
        </Fab>
        <Fab onClick={() => controls.current?.reset()} label="My Location">
          <LocateFixed size={22} strokeWidth={2.2} aria-hidden />
        </Fab>
        <Fab onClick={() => router.push("/search")} label="Search">
          <Search size={22} strokeWidth={2.2} aria-hidden />
        </Fab>
        <Fab
          onClick={toggleOverview}
          label={isOverview ? "Street view" : "Overview"}
          pressed={isOverview}
          background={isOverview ? "#b9a6e3" : "#fbf4e3"}
        >
          {isOverview ? (
            <ZoomIn size={22} strokeWidth={2.2} aria-hidden />
          ) : (
            <MapIcon size={22} strokeWidth={2.2} aria-hidden />
          )}
        </Fab>
      </div>

      {/* Map data credits (required by the OpenStreetMap licence and Stadia Maps) */}
      <div
        style={{
          position: "absolute",
          bottom: 92,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 20,
          fontSize: "9px",
          color: "#5d5163",
          whiteSpace: "nowrap",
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
        </a>{" "}
        ©{" "}
        <a
          href="https://stadiamaps.com/"
          target="_blank"
          rel="noreferrer"
          style={{ color: "inherit" }}
        >
          Stadia Maps
        </a>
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

      {/* Above the bottom row: genre filter, Live Now, and post a busker */}
      <div
        style={{
          position: "absolute",
          bottom: 178,
          left: 14,
          right: 14,
          zIndex: 20,
          display: "flex",
          gap: 8,
          alignItems: "flex-end",
        }}
      >
        <div style={{ position: "relative" }}>
          <button
            type="button"
            className="h-chip"
            aria-label="Filter by Genre"
            aria-pressed={showGenres || selectedGenres.length > 0}
            aria-expanded={showGenres}
            onClick={() => setShowGenres(!showGenres)}
            style={{ boxShadow: "0 3px 0 #241c2b" }}
          >
            <Guitar size={15} strokeWidth={2.4} aria-hidden />
            {selectedGenres.length > 0 ? `GENRE · ${selectedGenres.length}` : "GENRE"}
          </button>
          {showGenres && (
            <div
              className="h-stk"
              style={{
                position: "absolute",
                bottom: 46,
                left: 0,
                padding: 10,
                width: 220,
                maxHeight: 260,
                overflowY: "auto",
              }}
            >
              <p className="h-lbl" style={{ margin: "0 0 8px" }}>
                Filter by genre
              </p>
              {allGenres.length === 0 && (
                <p style={{ fontSize: 11, margin: 0 }}>No shows tonight yet.</p>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {allGenres.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="h-chip"
                    aria-pressed={selectedGenres.includes(g)}
                    onClick={() => toggleGenre(g)}
                    style={{
                      height: 28,
                      fontSize: 11,
                      padding: "0 9px",
                      textTransform: "capitalize",
                    }}
                  >
                    {genreLabel(g)}
                  </button>
                ))}
              </div>
              {selectedGenres.length > 0 && (
                <button
                  type="button"
                  className="h-btn h-btn--cream"
                  onClick={() => setSelectedGenres([])}
                  style={{ marginTop: 10, width: "100%", minHeight: 34, fontSize: 12 }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>

        {todayEvents.length > 0 && (
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="h-chip"
              aria-expanded={showEvents}
              aria-label={`${todayEvents.length} Live Now`}
              aria-controls="bf-live-now"
              onClick={() => setShowEvents(!showEvents)}
              style={{ background: "#f2d184", boxShadow: "0 3px 0 #241c2b" }}
            >
              <span className="eq" aria-hidden style={{ height: 12 }}>
                <i />
                <i />
                <i />
              </span>
              {todayEvents.length} LIVE
            </button>
            {showEvents && (
              <div
                id="bf-live-now"
                className="h-stk"
                style={{
                  position: "absolute",
                  bottom: 46,
                  left: "50%",
                  transform: "translateX(-50%)",
                  padding: 10,
                  width: 290,
                  maxWidth: "calc(100vw - 2rem)",
                  maxHeight: 260,
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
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
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "#f2e8d3",
                        border: "2px solid #241c2b",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        fontFamily: "inherit",
                        color: "#241c2b",
                      }}
                    >
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontWeight: 700, fontSize: 12 }}>
                          {e.artistName}
                        </span>
                        <span style={{ display: "block", color: "#5d5163", fontSize: 10 }}>
                          {e.venue.name} · {showTime(e.startsAt)}
                        </span>
                      </span>
                      {genre && (
                        <span
                          style={{
                            background: "#9cc6e6",
                            border: "2px solid #241c2b",
                            borderRadius: 999,
                            padding: "1px 8px",
                            fontSize: 10,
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
        )}

        <button
          type="button"
          className="h-chip"
          onClick={() => setShowBuskerPost(true)}
          aria-label="Live Music Nearby"
          style={{ marginLeft: "auto", background: "#eea6bd", boxShadow: "0 3px 0 #241c2b" }}
        >
          <Mic size={15} strokeWidth={2.4} aria-hidden />
          BUSKER
        </button>
      </div>

      {/* Bottom left: the player card, to their profile */}
      <Link
        href="/profile"
        aria-label={`My bard, ${profile?.playerName || "Music Fan"}, level ${profile?.level ?? 1}`}
        className="h-stk"
        style={{
          position: "absolute",
          left: 14,
          bottom: 104,
          zIndex: 20,
          width: 196,
          height: 62,
          overflow: "hidden",
          display: "flex",
          padding: 0,
          textDecoration: "none",
        }}
      >
        <span
          style={{
            width: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRight: "2.5px solid #241c2b",
          }}
        >
          <MiniBard />
        </span>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <span
            style={{ flex: 1, display: "flex", alignItems: "center", gap: 6, padding: "0 9px" }}
          >
            <span
              style={{
                fontSize: 14,
                fontWeight: 700,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {profile?.playerName || "Music Fan"}
            </span>
            <span
              style={{
                marginLeft: "auto",
                fontSize: 10,
                fontWeight: 700,
                padding: "1px 5px",
                borderRadius: 4,
                background: "#241c2b",
                color: "#f2d184",
                flexShrink: 0,
              }}
            >
              LV {profile?.level ?? 1}
            </span>
          </span>
          <span
            style={{
              height: 22,
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "0 9px",
              background: "#9cc6e6",
              borderTop: "2px solid #241c2b",
              fontSize: 9,
              fontWeight: 700,
            }}
          >
            <Music size={12} strokeWidth={2.6} aria-hidden />
            {profile?.coins ?? 0} COINS
          </span>
        </span>
      </Link>

      {/* Bottom right: MAP / LIST */}
      <div
        role="group"
        aria-label="View"
        className="h-stk"
        style={{
          position: "absolute",
          right: 14,
          bottom: 110,
          zIndex: 20,
          display: "flex",
          padding: 0,
          overflow: "hidden",
        }}
      >
        <span
          aria-current="page"
          style={{ padding: "12px 13px", fontSize: 11, fontWeight: 700, background: "#eea6bd" }}
        >
          MAP
        </span>
        <Link
          href="/discover"
          style={{
            padding: "12px 13px",
            fontSize: 11,
            fontWeight: 700,
            textDecoration: "none",
            color: "#241c2b",
            borderLeft: "2.5px solid #241c2b",
          }}
        >
          LIST
        </Link>
      </div>
    </div>
  );
}
