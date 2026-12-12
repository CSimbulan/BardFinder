"use client";

// A small map for pinning where a venue is: tap to drop the pin, or drag it. It draws with
// MapLibre and OpenFreeMap, like the main map (free, no account), and reads `window` when it
// loads, so pages load this file in the browser only (next/dynamic, ssr: false). Browsers that
// can't draw it get a note instead: the address box above can place the pin on its own.
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

const CITY_HALL: [number, number] = [43.6532, -79.3832];
const STYLE = "https://tiles.openfreemap.org/styles/positron";

function pinElement(): HTMLElement {
  const el = document.createElement("div");
  el.textContent = "📍";
  el.style.fontSize = "28px";
  el.style.lineHeight = "1";
  el.style.cursor = "grab";
  el.setAttribute("aria-hidden", "true");
  return el;
}

export default function PinPicker({
  pin,
  onPick,
}: {
  pin: [number, number] | null;
  onPick: (lat: number, lng: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  const startPin = useRef(pin);
  const [noMap] = useState(() => !document.createElement("canvas").getContext("webgl2"));

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!box.current || noMap) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    const at = startPin.current;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: STYLE,
        center: [(at ?? CITY_HALL)[1], (at ?? CITY_HALL)[0]],
        zoom: at ? 16 : 12,
        attributionControl: { compact: true },
        // North stays up, as on the main map.
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      return;
    }
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.on("click", (e: maplibregl.MapMouseEvent) => onPickRef.current(e.lngLat.lat, e.lngLat.lng));
    // The map credits start folded into their ⓘ button: open, they'd cover half this small map.
    map.once("load", () =>
      map
        .getContainer()
        .querySelector(".maplibregl-ctrl-attrib")
        ?.classList.remove("maplibregl-compact-show"),
    );
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [noMap]);

  // The pin follows the form: placed by a tap, a drag, the GPS button or an address picked above.
  const lat = pin?.[0];
  const lng = pin?.[1];
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lat === undefined || lng === undefined) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const marker = new maplibregl.Marker({
        element: pinElement(),
        draggable: true,
        anchor: "bottom",
      });
      marker.on("dragend", () => {
        const { lat: la, lng: ln } = marker.getLngLat();
        onPickRef.current(la, ln);
      });
      markerRef.current = marker.setLngLat([lng, lat]).addTo(map);
    } else {
      markerRef.current.setLngLat([lng, lat]);
    }
    if (!map.getBounds().contains([lng, lat])) {
      map.jumpTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 16) });
    }
  }, [lat, lng]);

  if (noMap) {
    return (
      <p
        role="status"
        style={{
          margin: 0,
          padding: "14px",
          borderRadius: "0.75rem",
          background: "#fbf4e3",
          border: "1px solid rgba(36,28,43,0.15)",
          color: "#5d5163",
          fontSize: "13px",
        }}
      >
        This browser can&apos;t show the map. Type the address above and pick a suggestion: that
        places the pin for you.
      </p>
    );
  }
  return (
    <div
      ref={box}
      aria-label="Map: tap where the venue is, or drag the pin"
      style={{ height: 220, width: "100%", borderRadius: "0.75rem", overflow: "hidden" }}
    />
  );
}
