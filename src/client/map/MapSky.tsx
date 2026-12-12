// The H sky band over the top of the tilted map: sky blue, a striped sun, a cloud, the floating
// island with the flying VW bus, rolling hills and a low skyline (no tower). Pointer events pass
// through to the map. Decorative only.

const INK = "#241c2b";
const BLOCKS: [number, number, number, string][] = [
  [0, 30, 40, "#cbbfe6"],
  [42, 24, 56, "#e9c7d2"],
  [80, 36, 34, "#bdd5ea"],
  [132, 26, 50, "#eadcb4"],
  [176, 40, 30, "#cbbfe6"],
  [228, 28, 46, "#e9c7d2"],
  [270, 34, 38, "#bdd5ea"],
  [318, 26, 54, "#eadcb4"],
  [358, 38, 32, "#cbbfe6"],
];

export function MapSky() {
  return (
    <div
      aria-hidden="true"
      className="bf-sky"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: "var(--bf-sky-h, 170px)",
        pointerEvents: "none",
        overflow: "hidden",
        background: "#a9c8e2",
        zIndex: 1,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: 22,
          width: 120,
          height: 120,
          marginLeft: -60,
          borderRadius: "50%",
          background: "#f2d184",
          border: `3px solid ${INK}`,
        }}
      />
      <svg
        className="bf-drift"
        viewBox="0 0 120 52"
        width="90"
        height="39"
        style={{ position: "absolute", right: "8%", bottom: 92 }}
      >
        <path
          d="M14 46 Q4 46 8 36 Q4 24 20 24 Q24 8 44 12 Q58 0 74 12 Q96 8 98 26 Q114 28 110 40 Q110 46 100 46Z"
          fill="#fbf4e3"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        className="bf-drift"
        viewBox="0 0 150 110"
        width="118"
        height="86"
        style={{ position: "absolute", left: "3%", bottom: 54, animationDelay: "-2s" }}
      >
        <path
          d="M18 60 L132 60 L106 84 L80 104 L54 86 Z"
          fill="#b9a6e3"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M40 66 L54 78 M96 66 L82 90 M70 64 V80"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M10 60 Q10 46 26 46 L124 46 Q140 46 140 60 Z"
          fill="#bcd9a2"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M86 12 H118 M102 12 V20" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <rect
          x="66"
          y="20"
          width="70"
          height="30"
          rx="11"
          fill="#fbf4e3"
          stroke={INK}
          strokeWidth="2.5"
        />
        <path
          d="M66 36 H136 V40 a10 10 0 0 1 -10 10 H76 a10 10 0 0 1 -10 -10Z"
          fill="#9cc6e6"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="73" y="24" width="12" height="8" rx="2.5" fill={INK} />
        <rect x="89" y="24" width="12" height="8" rx="2.5" fill={INK} />
        <rect x="105" y="24" width="12" height="8" rx="2.5" fill={INK} />
        <rect x="121" y="24" width="10" height="8" rx="2.5" fill={INK} />
        <path
          d="M56 30 h-14 M58 38 h-20 M56 46 h-10"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="3 4"
        />
        <circle cx="30" cy="38" r="9" fill="#8fbf86" stroke={INK} strokeWidth="2.2" />
      </svg>
      {/* Skyline and hills, repeated across any width. */}
      <svg
        width="100%"
        height="64"
        style={{ position: "absolute", left: 0, bottom: 0, display: "block" }}
      >
        <defs>
          <pattern id="bf-sky-town" width="400" height="64" patternUnits="userSpaceOnUse">
            {BLOCKS.map(([x, w, h, fill]) => (
              <rect
                key={x}
                x={x}
                y={64 - h}
                width={w}
                height={h + 4}
                rx="3"
                fill={fill}
                stroke={INK}
                strokeWidth="2"
              />
            ))}
            <path
              d="M-20 70 Q 40 18 110 70 Z M 70 70 Q 150 8 240 70 Z M 210 70 Q 300 26 420 70 Z"
              fill="#a9cf96"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </pattern>
        </defs>
        <rect width="100%" height="64" fill="url(#bf-sky-town)" />
        <rect y="61.5" width="100%" height="3" fill={INK} />
      </svg>
    </div>
  );
}
