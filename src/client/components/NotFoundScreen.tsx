"use client";

import { useRouter } from "next/navigation";

/** The old app's 404 screen. */
export function NotFoundScreen() {
  const router = useRouter();
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #0a0a1e 0%, #0f1a3d 50%, #0a0a1e 100%)",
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
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            fontSize: "6rem",
            margin: "0 0 0",
            background: "linear-gradient(135deg,#22d3ee,#a78bfa)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            lineHeight: 1,
          }}
        >
          404
        </h1>
        <h2
          style={{
            color: "white",
            fontFamily: "Poppins,sans-serif",
            fontWeight: 800,
            fontSize: "1.4rem",
            margin: "12px 0 8px",
          }}
        >
          This page left the stage
        </h2>
        <p
          style={{
            color: "rgba(255,255,255,0.4)",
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
              background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
              border: "none",
              borderRadius: 999,
              color: "white",
              fontWeight: 800,
              fontSize: "15px",
              cursor: "pointer",
              fontFamily: "Poppins,sans-serif",
              boxShadow: "0 8px 24px rgba(34,211,238,0.3)",
            }}
          >
            🗺️ Back to Map
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            style={{
              padding: "13px",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 999,
              color: "rgba(255,255,255,0.6)",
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
