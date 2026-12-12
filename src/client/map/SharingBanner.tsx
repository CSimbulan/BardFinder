"use client";

import { MapPin } from "lucide-react";

/**
 * While the player shares their location: who sees them and for how long, with a way to stop.
 * Shown on the map so sharing is never on without them knowing.
 */
export function SharingBanner({
  viewers,
  until,
  now,
  onStop,
  stopping,
  top,
}: {
  viewers: number;
  until: Date;
  now: number;
  onStop: () => void;
  stopping: boolean;
  top: number;
}) {
  const minutes = Math.max(1, Math.ceil((until.getTime() - now) / 60_000));
  return (
    <div
      role="status"
      style={{
        position: "absolute",
        // Under the wordmark, clear of the buttons down the right and the check-in card below.
        top,
        left: 14,
        right: 76,
        margin: "0 auto",
        zIndex: 20,
        display: "flex",
        alignItems: "center",
        gap: 8,
        width: "max-content",
        padding: "6px 6px 6px 12px",
        background: "#fbf4e3",
        border: "2px solid #241c2b",
        borderRadius: 16,
        boxShadow: "0 2px 0 #241c2b",
        fontSize: 12,
        fontWeight: 700,
        color: "#241c2b",
      }}
    >
      <MapPin size={14} color="#a8436b" aria-hidden="true" style={{ flexShrink: 0 }} />
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}>
        <span>Sharing location</span>
        <span style={{ fontWeight: 400, fontSize: 11 }}>
          {viewers === 1 ? "1 friend" : `${viewers} friends`} · {minutes} min left
        </span>
      </span>
      <button
        type="button"
        onClick={onStop}
        disabled={stopping}
        style={{
          font: "inherit",
          padding: "4px 10px",
          borderRadius: 999,
          border: "2px solid #2f6584",
          background: "#fbf4e3",
          color: "#2f6584",
          cursor: "pointer",
          flexShrink: 0,
          whiteSpace: "nowrap",
        }}
      >
        Stop Sharing
      </button>
    </div>
  );
}
