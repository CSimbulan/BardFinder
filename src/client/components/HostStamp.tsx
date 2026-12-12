import { useId } from "react";

// The Approved Host badge: a tilted guitar-pick stamp for profiles and show pages, and a small
// pill for tight spots (lists, a host's name in a line).

/** The guitar-pick stamp, tilted, "APPROVED HOST" round its edge. */
export function HostStamp({ size = 72 }: { size?: number }) {
  const arc = `host-stamp-arc-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      role="img"
      aria-label="Approved Host"
      width={size}
      height={size * 1.1}
      viewBox="0 0 100 110"
      style={{ transform: "rotate(-12deg)", flexShrink: 0 }}
    >
      <title>Approved Host</title>
      <defs>
        <path id={arc} d="M 22 44 A 30 30 0 0 1 78 44" />
      </defs>
      {/* The pick: round on top, coming to a soft point. */}
      <path
        d="M50 4 C78 4 96 18 96 40 C96 64 70 92 50 106 C30 92 4 64 4 40 C4 18 22 4 50 4 Z"
        fill="#f2d184"
        stroke="#241c2b"
        strokeWidth="4"
      />
      <path
        d="M50 14 C72 14 86 25 86 41 C86 60 66 82 50 94 C34 82 14 60 14 41 C14 25 28 14 50 14 Z"
        fill="none"
        stroke="#241c2b"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <text
        fontFamily="'Space Mono', monospace"
        fontWeight="900"
        fontSize="11"
        fill="#241c2b"
        letterSpacing="1"
      >
        <textPath href={`#${arc}`} startOffset="50%" textAnchor="middle">
          APPROVED
        </textPath>
      </text>
      <text
        x="50"
        y="62"
        textAnchor="middle"
        fontFamily="'Space Mono', monospace"
        fontWeight="900"
        fontSize="15"
        fill="#241c2b"
      >
        HOST
      </text>
      <text x="50" y="80" textAnchor="middle" fontSize="13">
        ★
      </text>
    </svg>
  );
}

/** The small version: a gold pill. */
export function HostPill() {
  return (
    <span
      title="Approved Host"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        background: "#f2d184",
        color: "#241c2b",
        border: "2px solid #241c2b",
        borderRadius: 999,
        padding: "1px 8px",
        fontSize: "10px",
        fontWeight: 900,
        letterSpacing: "0.06em",
        whiteSpace: "nowrap",
        verticalAlign: "middle",
      }}
    >
      🎸 APPROVED HOST
    </span>
  );
}
