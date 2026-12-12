"use client";

// The Leaflet map: tiles, venue pins in clusters, and the player's character walking where they
// are (a dot until the character loads). Leaflet reads `window`
// when it loads, so MapScreen loads this file in the browser only (next/dynamic, ssr: false).
import "leaflet/dist/leaflet.css";
import "./venue-map.css";
import L from "leaflet";
import { MarkerClusterGroup, type MarkerCluster } from "leaflet.markercluster";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { playerColor, walkSprite, type AvatarGear, type AvatarLook } from "@/client/avatar/draw";
import { genreColor } from "@/lib/events";
import { venueGlyphSvg } from "@/lib/venue-glyphs";
import type { MapVenue } from "@/lib/venues";

export type LatLng = [number, number];

/** What the buttons over the map can do to it. */
export type MapControls = {
  /** Back to where you are (or City Hall), facing north. */
  reset: () => void;
  /** Zoom out to see the whole downtown, or back in. */
  overview: (on: boolean) => void;
  /**
   * Glide over to a place and zoom in (a venue opened from its page's Show on Map), keeping it in
   * the middle of the part of the map not covered by the bottom `covered` share of the screen.
   */
  focus: (at: LatLng, covered?: number) => void;
};

export const CITY_HALL: LatLng = [43.6532, -79.3832];
const OVERVIEW_CENTER: LatLng = [43.665, -79.39];
/** Pins and clusters move only from this zoom in (see venue-map.css). */
const ANIMATE_FROM_ZOOM = 14;

/** The player as the map draws them. */
export type MapPlayer = { look: AvatarLook; gear: AvatarGear; name: string };

/** A busker pin as the map draws it. */
export type MapBusker = {
  id: string;
  kind: "PERFORMING" | "SPOTTED";
  name?: string | null;
  genre: string;
  latitude: number;
  longitude: number;
  sightings: number;
};

type Props = {
  venues: MapVenue[];
  /** Venues with a show today: their pins dance. */
  liveVenueIds: Set<string>;
  userLocation: LatLng | null;
  /** Drawn at their location; null shows a plain dot. */
  player: MapPlayer | null;
  onSelect: (venue: MapVenue) => void;
  /** Street musicians on the map right now. */
  buskers: MapBusker[];
  /** Friends sharing their location (Settings → Share My Location). */
  friends?: MapFriend[];
  onSelectBusker: (busker: MapBusker) => void;
  onBearing: (degrees: number) => void;
  controlsRef: RefObject<MapControls | null>;
};

export default function VenueMap({
  venues,
  liveVenueIds,
  userLocation,
  player,
  onSelect,
  buskers,
  friends = [],
  onSelectBusker,
  onBearing,
  controlsRef,
}: Props) {
  return (
    <MapContainer
      center={userLocation ?? CITY_HALL}
      zoom={15}
      style={{ height: "100%", width: "100%" }}
      zoomControl={false}
      attributionControl={false}
    >
      <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png" />
      <RotationHandler onBearing={onBearing} />
      <Controls controlsRef={controlsRef} userLocation={userLocation} onBearing={onBearing} />
      <AnimationGate />
      {userLocation && <PlayerMarker position={userLocation} player={player} />}
      <ClusterLayer venues={venues} liveVenueIds={liveVenueIds} onSelect={onSelect} />
      {buskers.map((b) => (
        <BuskerMarker key={b.id} busker={b} onSelect={onSelectBusker} />
      ))}
      {friends.map((f) => (
        <FriendMarker key={f.id} friend={f} />
      ))}
    </MapContainer>
  );
}

export type MapFriend = { id: string; name: string; latitude: number; longitude: number };

/** A friend sharing their location: a pink dot with their name (as text, never HTML). */
function FriendMarker({ friend }: { friend: MapFriend }) {
  const icon = useMemo(() => {
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText =
      "display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:auto";
    const dot = document.createElement("div");
    dot.style.cssText =
      "width:14px;height:14px;border-radius:50%;background:#eea6bd;border:2px solid #241c2b";
    const tag = document.createElement("div");
    tag.style.cssText =
      "background:rgba(251,244,227,0.85);color:#241c2b;font-size:10px;font-weight:700;padding:1px 6px;border-radius:8px;white-space:nowrap";
    tag.textContent = Array.from(friend.name).slice(0, 14).join("");
    el.append(dot, tag);
    return L.divIcon({ html: el, className: "", iconSize: [80, 34], iconAnchor: [40, 9] });
  }, [friend.name]);
  return (
    <Marker
      position={[friend.latitude, friend.longitude]}
      icon={icon}
      title={`${friend.name} (sharing their location)`}
      alt={friend.name}
      zIndexOffset={400}
    />
  );
}

/**
 * A busker pin: their genre's colour, 🎵 for a busker who went live or 👀 for a spotted one, a
 * count when several players saw them, and the name as text (never as HTML).
 */
function BuskerMarker({
  busker,
  onSelect,
}: {
  busker: MapBusker;
  onSelect: (busker: MapBusker) => void;
}) {
  const label = busker.kind === "PERFORMING" ? (busker.name ?? "Busker") : "Spotted busker";
  const { genre, kind, sightings } = busker;
  const icon = useMemo(() => {
    const el = document.createElement("div");
    el.className = "bf-busker";
    el.setAttribute("aria-hidden", "true");
    el.style.setProperty("--bf-busker-color", genreColor(genre));
    const pulse = document.createElement("div");
    pulse.className = "bf-busker__pulse";
    const badge = document.createElement("div");
    badge.className = "bf-busker__badge";
    badge.textContent = kind === "SPOTTED" ? "👀" : "🎵";
    if (sightings > 1) {
      const count = document.createElement("span");
      count.className = "bf-busker__count";
      count.textContent = String(sightings);
      badge.append(count);
    }
    const tag = document.createElement("div");
    tag.className = "bf-busker__name";
    tag.textContent = Array.from(label).slice(0, 12).join("");
    el.append(pulse, badge, tag);
    return L.divIcon({ html: el, className: "", iconSize: [64, 68], iconAnchor: [32, 68] });
  }, [genre, kind, sightings, label]);

  return (
    <Marker
      position={[busker.latitude, busker.longitude]}
      icon={icon}
      title={label}
      alt={label}
      zIndexOffset={500}
      eventHandlers={{ click: () => onSelect(busker) }}
    />
  );
}

const YOU_ARE_HERE = L.divIcon({
  html: '<div class="bf-you"></div>',
  className: "",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/**
 * The player's character walking on the spot where they are, with a pulsing ring and their name,
 * as in the old app. The four walk frames are drawn once into a sprite that CSS steps through
 * (the old marker redrew and re-encoded the canvas six times a second).
 */
function PlayerMarker({ position, player }: { position: LatLng; player: MapPlayer | null }) {
  const key = player ? JSON.stringify(player) : "";
  const icon = useMemo(() => {
    if (!key) return YOU_ARE_HERE;
    const { look, gear, name } = JSON.parse(key) as MapPlayer;
    const el = document.createElement("div");
    el.className = "bf-avatar";
    el.style.setProperty("--bf-avatar-color", playerColor(look, gear));

    const ring = document.createElement("div");
    ring.className = "bf-avatar__ring";
    const sprite = document.createElement("div");
    sprite.className = "bf-avatar__sprite";
    sprite.style.backgroundImage = `url("${walkSprite(look, gear)}")`;
    const tag = document.createElement("div");
    tag.className = "bf-avatar__name";
    tag.textContent = Array.from(name).slice(0, 10).join("");
    el.append(ring, sprite, tag);

    return L.divIcon({ html: el, className: "", iconSize: [52, 86], iconAnchor: [26, 86] });
  }, [key]);

  return (
    <Marker
      position={position}
      icon={icon}
      interactive={false}
      keyboard={false}
      zIndexOffset={1000}
    />
  );
}

function paneOf(map: L.Map) {
  return map.getContainer().querySelector<HTMLElement>(".leaflet-map-pane");
}

/** Two-finger rotate on touch screens, as in the old app. */
function RotationHandler({ onBearing }: { onBearing: (degrees: number) => void }) {
  const map = useMap();
  useEffect(() => {
    let startAngle: number | null = null;
    let startBearing = 0;
    let currentBearing = 0;
    const angle = (t: TouchList) =>
      (Math.atan2(t[1]!.clientY - t[0]!.clientY, t[1]!.clientX - t[0]!.clientX) * 180) / Math.PI;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        startAngle = angle(e.touches);
        startBearing = currentBearing;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || startAngle === null) return;
      currentBearing = (startBearing + angle(e.touches) - startAngle) % 360;
      onBearing(currentBearing);
      const pane = paneOf(map);
      if (pane) {
        const t = pane.style.transform.replace(/rotate\([^)]*\)\s*/g, "");
        pane.style.transform = `${t} rotate(${currentBearing}deg)`;
        pane.style.transformOrigin = "center center";
      }
    };
    const onTouchEnd = () => {
      startAngle = null;
    };
    const c = map.getContainer();
    c.addEventListener("touchstart", onTouchStart, { passive: true });
    c.addEventListener("touchmove", onTouchMove, { passive: true });
    c.addEventListener("touchend", onTouchEnd);
    return () => {
      c.removeEventListener("touchstart", onTouchStart);
      c.removeEventListener("touchmove", onTouchMove);
      c.removeEventListener("touchend", onTouchEnd);
    };
  }, [map, onBearing]);
  return null;
}

function Controls({
  controlsRef,
  userLocation,
  onBearing,
}: {
  controlsRef: RefObject<MapControls | null>;
  userLocation: LatLng | null;
  onBearing: (degrees: number) => void;
}) {
  const map = useMap();
  useEffect(() => {
    controlsRef.current = {
      reset: () => {
        onBearing(0);
        const pane = paneOf(map);
        if (pane) pane.style.transform = pane.style.transform.replace(/rotate\([^)]*\)\s*/g, "");
        map.setView(userLocation ?? CITY_HALL, 15, { animate: true });
      },
      overview: (on) =>
        on
          ? map.setView(OVERVIEW_CENTER, 12, { animate: true })
          : map.setView(CITY_HALL, 15, { animate: true }),
      focus: (at, covered = 0) => {
        const zoom = 17;
        const shift = (map.getSize().y * covered) / 2;
        const center = map.unproject(map.project(at, zoom).add([0, shift]), zoom);
        map.flyTo(center, zoom, { duration: 1.2 });
      },
    };
  }, [map, controlsRef, userLocation, onBearing]);
  return null;
}

/** Lets pins move only when zoomed in and while the map is still (see venue-map.css). */
function AnimationGate() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const resume = () => el.classList.toggle("bf-animate", map.getZoom() >= ANIMATE_FROM_ZOOM);
    const pause = () => el.classList.remove("bf-animate");
    resume();
    map.on("movestart zoomstart", pause);
    map.on("moveend zoomend", resume);
    return () => {
      map.off("movestart zoomstart", pause);
      map.off("moveend zoomend", resume);
    };
  }, [map]);
  return null;
}

// Pins with a show today, for the cluster bubbles' colour.
const liveMarkers = new WeakSet<L.Marker>();

// One icon per type and state, shared by every pin that uses it. The drawing is hidden from screen
// readers, so a pin is announced by its marker title (the venue name), not its emojis.
const pinIcons = new Map<string, L.DivIcon>();
function pinIcon(type: string, live: boolean): L.DivIcon {
  const key = `${type}:${live}`;
  let icon = pinIcons.get(key);
  if (!icon) {
    const glyph = venueGlyphSvg(type);
    icon = L.divIcon({
      html:
        `<div class="bf-pin${live ? " bf-pin--live" : ""}" aria-hidden="true">` +
        `<div class="bf-pin__badge">${glyph}</div>` +
        (live
          ? '<div class="bf-pin__eq"><span class="eq"><i></i><i></i><i></i></span></div>'
          : "") +
        '<div class="bf-pin__stem"></div></div>',
      className: "",
      iconSize: [40, 46],
      iconAnchor: [20, 46],
    });
    pinIcons.set(key, icon);
  }
  return icon;
}

function clusterIcon(cluster: MarkerCluster<L.Marker>): L.DivIcon {
  const live = cluster.getAllChildMarkers().some((m) => liveMarkers.has(m));
  return L.divIcon({
    html:
      `<div class="bf-cluster${live ? " bf-cluster--live" : ""}">` +
      `<span class="bf-cluster__count">${cluster.getChildCount()}</span>` +
      '<span class="bf-cluster__label">VENUES</span></div>',
    className: "",
    iconSize: [54, 54],
    iconAnchor: [27, 27],
  });
}

function ClusterLayer({
  venues,
  liveVenueIds,
  onSelect,
}: {
  venues: MapVenue[];
  liveVenueIds: Set<string>;
  onSelect: (venue: MapVenue) => void;
}) {
  const map = useMap();
  const groupRef = useRef<MarkerClusterGroup<L.Marker> | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  // One cluster group for the life of the map; nearby pins merge into a count bubble until zoom 16.
  useEffect(() => {
    const group = new MarkerClusterGroup<L.Marker>({
      iconCreateFunction: clusterIcon,
      clusterLabel: (cluster) => `${cluster.getChildCount()} venues`,
      showCoverageOnHover: false,
      maxClusterRadius: 50,
      disableClusteringAtZoom: 16,
      chunkedLoading: true,
    });
    // The package's type declarations are written for Leaflet 2; at runtime it supports 1.9.
    const layer = group as unknown as L.Layer;
    map.addLayer(layer);
    groupRef.current = group;
    return () => {
      map.removeLayer(layer);
      groupRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const markers = venues.map((venue) => {
      const live = liveVenueIds.has(venue.id);
      const marker = L.marker([venue.latitude, venue.longitude], {
        icon: pinIcon(venue.venueType, live),
        title: venue.name,
      });
      if (live) liveMarkers.add(marker);
      marker.on("click", () => onSelectRef.current(venue));
      return marker;
    });
    group.clearLayers();
    group.addLayers(markers);
  }, [venues, liveVenueIds]);

  return null;
}
