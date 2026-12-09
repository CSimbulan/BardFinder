// The onboarding artwork, carried over from the old app's Onboarding page: the logo mark and the
// animated Toronto skyline. Plain SVG, no hooks, so server and client components can both use it.

// Star positions and sizes. The old app picked each star's size at random on every render; a
// fixed pick looks the same and renders identically on the server and in the browser.
const STARS: [number, number, number][] = [
  [20, 15, 0.8],
  [60, 8, 1.2],
  [100, 20, 0.8],
  [150, 5, 1.2],
  [200, 12, 1.2],
  [250, 18, 0.8],
  [290, 6, 1.2],
  [310, 22, 0.8],
  [40, 30, 1.2],
  [180, 25, 0.8],
];

/** Animated city skyline. Needs the `float` keyframes (see ONBOARDING_KEYFRAMES). */
export function CityIllustration() {
  return (
    <svg
      width="320"
      height="160"
      viewBox="0 0 320 160"
      style={{ display: "block", margin: "0 auto" }}
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e3a5f" />
        </linearGradient>
        <linearGradient id="building1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="building2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="building3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ec4899" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Sky */}
      <rect width="320" height="160" fill="url(#sky)" />

      {/* Stars */}
      {STARS.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="white" opacity={0.4 + i * 0.05} />
      ))}

      {/* Moon */}
      <circle cx="280" cy="24" r="14" fill="#fef3c7" opacity="0.9" />
      <circle cx="288" cy="20" r="11" fill="url(#sky)" />

      {/* Buildings — back layer */}
      <rect x="0" y="90" width="40" height="70" fill="#0f172a" opacity="0.9" />
      <rect x="50" y="70" width="35" height="90" fill="#0f172a" opacity="0.9" />
      <rect x="100" y="80" width="28" height="80" fill="#0f172a" opacity="0.9" />
      <rect x="200" y="75" width="32" height="85" fill="#0f172a" opacity="0.9" />
      <rect x="245" y="85" width="38" height="75" fill="#0f172a" opacity="0.9" />
      <rect x="290" y="65" width="30" height="95" fill="#0f172a" opacity="0.9" />

      {/* Buildings — front/main */}
      <rect x="10" y="100" width="50" height="60" rx="2" fill="url(#building1)" />
      <rect x="70" y="60" width="45" height="100" rx="2" fill="url(#building2)" />
      <rect x="130" y="85" width="55" height="75" rx="2" fill="url(#building3)" />
      <rect x="195" y="50" width="40" height="110" rx="2" fill="url(#building1)" />
      <rect x="250" y="90" width="70" height="70" rx="2" fill="url(#building2)" />

      {/* CN Tower */}
      <rect x="155" y="20" width="10" height="140" fill="#22d3ee" opacity="0.5" />
      <rect x="150" y="65" width="20" height="5" rx="2" fill="#22d3ee" opacity="0.4" />
      <circle
        cx="160"
        cy="45"
        r="12"
        fill="#22d3ee"
        opacity="0.25"
        stroke="#22d3ee"
        strokeWidth="1"
      />
      <circle cx="160" cy="20" r="3" fill="#22d3ee" filter="url(#glow)" opacity="0.9" />

      {/* Windows — lit up */}
      {[
        [15, 110],
        [15, 122],
        [25, 110],
        [25, 122],
        [35, 110],
      ].map(([x, y], i) => (
        <rect key={`w1${i}`} x={x} y={y} width="6" height="8" rx="1" fill="#fbbf24" opacity="0.5" />
      ))}
      {[
        [75, 75],
        [75, 90],
        [85, 75],
        [85, 90],
        [95, 75],
        [95, 90],
      ].map(([x, y], i) => (
        <rect key={`w2${i}`} x={x} y={y} width="6" height="8" rx="1" fill="#22d3ee" opacity="0.5" />
      ))}
      {[
        [200, 60],
        [200, 75],
        [210, 60],
        [210, 75],
        [220, 60],
      ].map(([x, y], i) => (
        <rect key={`w3${i}`} x={x} y={y} width="6" height="8" rx="1" fill="#a855f7" opacity="0.5" />
      ))}
      {[
        [135, 95],
        [135, 110],
        [150, 95],
        [150, 110],
        [165, 95],
      ].map(([x, y], i) => (
        <rect key={`w4${i}`} x={x} y={y} width="7" height="8" rx="1" fill="#ec4899" opacity="0.4" />
      ))}

      {/* Ground glow */}
      <rect x="0" y="148" width="320" height="12" fill="rgba(34,211,238,0.08)" />
      <rect x="0" y="155" width="320" height="5" fill="rgba(34,211,238,0.15)" />

      {/* Neon signs on buildings */}
      <text x="76" y="56" fontSize="8" fill="#22d3ee" opacity="0.8" fontWeight="bold">
        LIVE
      </text>
      <text x="200" y="46" fontSize="7" fill="#a855f7" opacity="0.8" fontWeight="bold">
        MUSIC
      </text>

      {/* Music notes floating */}
      <text
        x="40"
        y="55"
        fontSize="14"
        opacity="0.6"
        style={{ animation: "float 3s ease-in-out infinite" }}
      >
        🎵
      </text>
      <text
        x="270"
        y="45"
        fontSize="12"
        opacity="0.5"
        style={{ animation: "float 4s ease-in-out infinite 1s" }}
      >
        🎶
      </text>
    </svg>
  );
}

/** BardFinder logo mark: a map pin with a music note. */
export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true">
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <filter id="logo-glow">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Outer ring */}
      <circle
        cx="28"
        cy="28"
        r="26"
        fill="rgba(34,211,238,0.1)"
        stroke="url(#logo-grad)"
        strokeWidth="2"
      />
      {/* Inner map pin shape */}
      <path
        d="M28 10 C20 10 14 16 14 24 C14 34 28 46 28 46 C28 46 42 34 42 24 C42 16 36 10 28 10Z"
        fill="url(#logo-grad)"
        filter="url(#logo-glow)"
        opacity="0.9"
      />
      {/* Music note inside pin */}
      <rect x="26" y="18" width="2.5" height="12" rx="1.2" fill="white" />
      <rect x="26" y="18" width="8" height="2.5" rx="1.2" fill="white" />
      <ellipse cx="24.5" cy="29" rx="3.5" ry="2.5" fill="white" />
      <rect x="31.5" y="22" width="2.5" height="2.5" rx="1.2" fill="white" />
    </svg>
  );
}

/** The BardFinder wordmark with the TORONTO rule under it, as on the onboarding screen. */
export function Wordmark({ as: Tag = "h1" }: { as?: "h1" | "div" }) {
  return (
    <>
      <Tag
        style={{
          fontFamily: "Poppins,sans-serif",
          fontWeight: 900,
          fontSize: "clamp(2.4rem,9vw,3.8rem)",
          background: "linear-gradient(135deg,#22d3ee 0%,#a78bfa 55%,#ec4899 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          margin: "10px 0 0",
          lineHeight: 1.05,
          letterSpacing: "-0.02em",
        }}
      >
        BardFinder
      </Tag>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
        <div
          style={{
            height: 1,
            width: 32,
            background: "linear-gradient(90deg,transparent,rgba(34,211,238,0.5))",
          }}
        />
        <span
          style={{
            color: "rgba(34,211,238,0.7)",
            fontWeight: 700,
            fontSize: "0.7rem",
            letterSpacing: "0.3em",
          }}
        >
          TORONTO
        </span>
        <div
          style={{
            height: 1,
            width: 32,
            background: "linear-gradient(90deg,rgba(34,211,238,0.5),transparent)",
          }}
        />
      </div>
    </>
  );
}

const NOTES = ["🎵", "🎸", "🎤", "🎶", "🥁", "🎹", "🎺", "🎻"];

/** Keyframes the onboarding screen defines for its floating notes and skyline. */
export const ONBOARDING_KEYFRAMES = `
  @keyframes float-note {
    0%,100% { transform: translateY(0) rotate(0deg); }
    50%      { transform: translateY(-22px) rotate(10deg); }
  }
  @keyframes float {
    0%,100% { transform: translateY(0); }
    50%      { transform: translateY(-8px); }
  }
`;

/** The onboarding screen's night-sky background, glow blobs and floating notes. */
export function OnboardingBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse at 50% -10%, #1e3a5f 0%, #0f172a 45%, #0a0a1e 100%)",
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
      {/* Ambient blobs */}
      <div
        style={{
          position: "absolute",
          top: "-15%",
          left: "-15%",
          width: "55vw",
          height: "55vw",
          borderRadius: "50%",
          background: "radial-gradient(circle,rgba(34,211,238,0.06),transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-10%",
          right: "-10%",
          width: "50vw",
          height: "50vw",
          borderRadius: "50%",
          background: "radial-gradient(circle,rgba(168,85,247,0.07),transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Floating notes */}
      {NOTES.map((n, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="float-note"
          style={
            {
              position: "absolute",
              left: `${6 + i * 12}%`,
              top: `${10 + (i % 4) * 20}%`,
              fontSize: `${1.1 + (i % 3) * 0.4}rem`,
              opacity: 0.1,
              animation: `float-note ${3 + i * 0.5}s ease-in-out infinite`,
              animationDelay: `${i * 0.3}s`,
              pointerEvents: "none",
              userSelect: "none",
              "--dur": `${3 + i * 0.5}s`,
            } as React.CSSProperties
          }
        >
          {n}
        </div>
      ))}

      {children}

      <style>{ONBOARDING_KEYFRAMES}</style>
    </div>
  );
}
