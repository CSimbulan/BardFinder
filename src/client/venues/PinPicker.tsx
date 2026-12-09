"use client";

// A small map for pinning where a venue is: tap to drop the pin (or drag it). Leaflet reads
// `window` when it loads, so pages load this file in the browser only (next/dynamic, ssr: false).
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

const CITY_HALL: [number, number] = [43.6532, -79.3832];

const PIN = L.divIcon({
  html: '<div style="font-size:28px;line-height:1;transform:translate(-50%,-100%)">📍</div>',
  className: "",
  iconSize: [0, 0],
});

function TapToPin({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/** Moves the view to a pin set from outside (the GPS button). */
function FollowPin({ pin }: { pin: [number, number] | null }) {
  const map = useMap();
  const lat = pin?.[0];
  const lng = pin?.[1];
  useEffect(() => {
    if (lat !== undefined && lng !== undefined && !map.getBounds().contains([lat, lng])) {
      map.setView([lat, lng], Math.max(map.getZoom(), 16));
    }
  }, [map, lat, lng]);
  return null;
}

export default function PinPicker({
  pin,
  onPick,
}: {
  pin: [number, number] | null;
  onPick: (lat: number, lng: number) => void;
}) {
  return (
    <MapContainer
      center={pin ?? CITY_HALL}
      zoom={pin ? 16 : 13}
      style={{ height: 220, width: "100%", borderRadius: "0.75rem" }}
      attributionControl={false}
    >
      <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png" />
      <TapToPin onPick={onPick} />
      <FollowPin pin={pin} />
      {pin && (
        <Marker
          position={pin}
          icon={PIN}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = (e.target as L.Marker).getLatLng();
              onPick(lat, lng);
            },
          }}
        />
      )}
    </MapContainer>
  );
}
