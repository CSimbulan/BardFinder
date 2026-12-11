// The welcome and sign-in artwork in the H style: flat shapes with ink outlines on a faded cream
// palette. Plain SVG, no hooks, so server and client components can both use it.

const INK = "#241c2b";

// A low skyline across the hills: [x, width, height, colour]. No single tall tower in the middle.
const SKYLINE: [number, number, number, string][] = [
  [8, 34, 46, "#fbf4e3"],
  [44, 26, 62, "#eea6bd"],
  [72, 40, 38, "#f2d184"],
  [116, 30, 54, "#fbf4e3"],
  [150, 44, 34, "#b9a6e3"],
  [198, 28, 58, "#efb187"],
  [230, 38, 42, "#fbf4e3"],
  [272, 30, 66, "#9cc6e6"],
  [306, 44, 40, "#f2d184"],
];

/** The welcome scene: sky, sun, a cloud, the floating island with the flying VW bus, hills and a
 *  low skyline. Needs the `float` keyframes (see ONBOARDING_KEYFRAMES). */
export function CityIllustration() {
  return (
    <svg
      viewBox="0 0 360 190"
      width="100%"
      style={{ display: "block", maxWidth: 420 }}
      aria-hidden="true"
    >
      <rect x="0" y="0" width="360" height="190" fill="#a9c8e2" />
      <circle cx="250" cy="96" r="44" fill="#f2d184" stroke={INK} strokeWidth="3" />
      <path
        d="M262 60 Q254 60 257 52 Q254 43 266 43 Q269 31 284 34 Q294 25 306 34 Q322 31 324 45 Q336 46 333 55 Q333 60 325 60Z"
        fill="#fbf4e3"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <g style={{ animation: "float 5s ease-in-out infinite" }}>
        <g transform="translate(16 10)">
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
        </g>
      </g>
      <path
        d="M-20 190 Q 40 120 110 190 Z M 70 190 Q 160 104 250 190 Z M 210 190 Q 300 126 400 190 Z"
        fill="#a9cf96"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {SKYLINE.map(([x, w, h, fill]) => (
        <rect
          key={x}
          x={x}
          y={190 - h}
          width={w}
          height={h + 4}
          rx="3"
          fill={fill}
          stroke={INK}
          strokeWidth="2.2"
        />
      ))}
    </svg>
  );
}

/** BardFinder logo mark: a round cream badge with a music note. */
export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="28" cy="27" r="24" fill="#241c2b" />
      <circle cx="28" cy="25" r="24" fill="#f2d184" stroke={INK} strokeWidth="3" />
      <path
        d="M24 34 V16 L36 13 V30"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21" cy="34" r="4" fill={INK} />
      <circle cx="33" cy="30" r="4" fill={INK} />
    </svg>
  );
}

/** The BARDFINDER wordmark in a cream sticker, with TORONTO under it. */
export function Wordmark({ as: Tag = "h1" }: { as?: "h1" | "div" }) {
  return (
    <>
      <Tag
        className="h-stk"
        style={{
          fontFamily: "'Space Mono', monospace",
          fontWeight: 700,
          fontSize: "clamp(1.6rem,7vw,2.2rem)",
          margin: "12px 0 0",
          padding: "4px 16px",
          lineHeight: 1.2,
          letterSpacing: "0.02em",
        }}
      >
        BARDFINDER
      </Tag>
      <span className="h-lbl" style={{ marginTop: 8, letterSpacing: "0.3em", color: "#241c2b" }}>
        TORONTO
      </span>
    </>
  );
}

/** Keyframes the welcome screen uses for the drifting island. */
export const ONBOARDING_KEYFRAMES = `
  @keyframes float {
    0%,100% { transform: translateY(0); }
    50%      { transform: translateY(-6px); }
  }
  @media (prefers-reduced-motion: reduce) {
    svg g { animation: none !important; }
  }
`;

/** The welcome and sign-in screens' plain paper background. */
export function OnboardingBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f2e8d3",
        color: INK,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {children}
      <style>{ONBOARDING_KEYFRAMES}</style>
    </div>
  );
}
