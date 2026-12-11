"use client";

import { useRouter } from "next/navigation";

/** The old app's 404 screen. */
export function NotFoundScreen() {
  const router = useRouter();
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #fbf4e3 0%, #fbf4e3 50%, #fbf4e3 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        textAlign: "center",
      }}
    >
      {/* Floating notes */}
      {["🎵", "🎸", "🎶"].map((n, i) => (
        <div
          key={i}
          aria-hidden="true"
          style={{
            position: "fixed",
            left: `${20 + i * 30}%`,
            top: `${10 + i * 20}%`,
            fontSize: "2rem",
            opacity: 0.06,
            animation: `float ${3 + i}s ease-in-out infinite`,
            pointerEvents: "none",
          }}
        >
          {n}
        </div>
      ))}

      <div style={{ maxWidth: 400 }}>
        <div style={{ fontSize: "5rem", marginBottom: 8 }}>🎵</div>
        <h1
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            fontSize: "6rem",
            margin: "0 0 0",
            background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            lineHeight: 1,
          }}
        >
          404
        </h1>
        <h2
          style={{
            color: "#241c2b",
            fontFamily: "'Space Mono', monospace",
            fontWeight: 800,
            fontSize: "1.4rem",
            margin: "12px 0 8px",
          }}
        >
          This page left the stage
        </h2>
        <p
          style={{
            color: "#5d5163",
            fontSize: "14px",
            marginBottom: 32,
            lineHeight: 1.6,
          }}
        >
          The page you&apos;re looking for doesn&apos;t exist, was removed, or the link might be
          broken.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            type="button"
            onClick={() => router.push("/")}
            style={{
              padding: "13px",
              background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
              border: "none",
              borderRadius: 999,
              color: "#241c2b",
              fontWeight: 800,
              fontSize: "15px",
              cursor: "pointer",
              fontFamily: "'Space Mono', monospace",
              boxShadow: "0 8px 24px rgba(156,198,230,0.3)",
            }}
          >
            🗺️ Back to Map
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            style={{
              padding: "13px",
              background: "rgba(36,28,43,0.05)",
              border: "1px solid rgba(36,28,43,0.1)",
              borderRadius: 999,
              color: "#241c2b",
              fontWeight: 700,
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            ← Go Back
          </button>
        </div>
      </div>

      <style>{`
        @keyframes float {
          0%,100% { transform: translateY(0); }
          50% { transform: translateY(-20px); }
        }
      `}</style>
    </div>
  );
}
