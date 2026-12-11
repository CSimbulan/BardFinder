"use client";

import { useRouter } from "next/navigation";
import { VenueGlyph } from "@/client/components/VenueGlyph";

// The printable check-in card, carried over from the old app's VenueQR.jsx. The QR image is now
// made on our server (the old one came from Google's retired chart service), and printing the
// page prints only the card.

export function VenueQrCard({
  name,
  address,
  venueType,
  points,
  qrSvg,
}: {
  name: string;
  address: string | null;
  venueType: string;
  points: number;
  /** The QR code as an SVG made on the server from our own data. */
  qrSvg: string;
}) {
  const router = useRouter();
  return (
    <div style={{ padding: "1rem 1rem 6rem", maxWidth: 500, margin: "0 auto" }}>
      <button
        type="button"
        className="bf-no-print"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
        style={{
          color: "rgba(255,255,255,0.5)",
          background: "none",
          border: "none",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: "13px",
          marginBottom: 16,
        }}
      >
        ← Back
      </button>

      <div className="bf-no-print" style={{ textAlign: "center", marginBottom: 24 }}>
        <h1
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "white",
            fontSize: "1.8rem",
          }}
        >
          📷 Venue QR Code
        </h1>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "13px" }}>
          Print this and display it at your venue
        </p>
      </div>

      {/* Printable QR card */}
      <div
        style={{
          background: "white",
          borderRadius: "1.5rem",
          padding: "2rem",
          textAlign: "center",
          marginBottom: 20,
          boxShadow: "0 8px 40px rgba(0,0,0,0.4)",
        }}
      >
        <div style={{ fontSize: "2rem", marginBottom: 8 }}>
          <VenueGlyph type={venueType} />
        </div>
        <h2
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#0f172a",
            fontSize: "1.4rem",
            margin: "0 0 4px",
          }}
        >
          {name}
        </h2>
        <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 20px" }}>{address || " "}</p>

        <div
          role="img"
          aria-label={`Check-in QR code for ${name}`}
          style={{
            width: 240,
            height: 240,
            margin: "0 auto 20px",
            borderRadius: 12,
            overflow: "hidden",
          }}
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />

        <div
          style={{
            background: "#f8fafc",
            borderRadius: "0.75rem",
            padding: "12px",
            marginBottom: 16,
          }}
        >
          <p
            style={{
              color: "#0f172a",
              fontWeight: 800,
              fontSize: "1rem",
              margin: "0 0 4px",
              fontFamily: "'Space Mono', monospace",
            }}
          >
            Scan to Check In
          </p>
          <p style={{ color: "#64748b", fontSize: "12px", margin: 0 }}>
            Earn <strong style={{ color: "#f59e0b" }}>+{points} points</strong> on BardFinder
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.9rem",
            }}
          >
            🎵
          </div>
          <span
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 900,
              color: "#0f172a",
              fontSize: "1rem",
            }}
          >
            BardFinder
          </span>
          <span style={{ color: "#94a3b8", fontSize: "12px" }}>· Toronto</span>
        </div>
      </div>

      {/* Instructions */}
      <div
        className="bf-no-print"
        style={{
          background: "rgba(10,10,30,0.85)",
          border: "1px solid rgba(34,211,238,0.2)",
          borderRadius: "1.25rem",
          padding: "1.25rem",
          marginBottom: 14,
        }}
      >
        <p
          style={{
            color: "rgba(255,255,255,0.5)",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.1em",
            marginBottom: 12,
          }}
        >
          HOW TO USE
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {[
            ["1️⃣", "Print this page and cut out the QR card"],
            ["2️⃣", "Display it at your entrance, bar, or stage"],
            ["3️⃣", "Fans scan it when they arrive with BardFinder"],
            ["4️⃣", "They earn points, you get more visibility on the map"],
          ].map(([num, text]) => (
            <div key={num} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: "1rem", flexShrink: 0 }}>{num}</span>
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px" }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Points breakdown */}
      <div
        className="bf-no-print"
        style={{
          background: "rgba(251,191,36,0.08)",
          border: "1px solid rgba(251,191,36,0.2)",
          borderRadius: "1.25rem",
          padding: "1.25rem",
        }}
      >
        <p
          style={{
            color: "rgba(255,255,255,0.5)",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.1em",
            marginBottom: 10,
          }}
        >
          POINTS BREAKDOWN
        </p>
        <div style={{ display: "flex", justifyContent: "space-around" }}>
          {[
            ["Bar / Cafe", "10 pts"],
            ["Club / Theater", "25 pts"],
            ["Concert Hall", "50 pts"],
          ].map(([type, pts]) => (
            <div key={type} style={{ textAlign: "center" }}>
              <p
                style={{
                  color: "#fbbf24",
                  fontWeight: 800,
                  fontSize: "1.1rem",
                  margin: "0 0 2px",
                  fontFamily: "'Space Mono', monospace",
                }}
              >
                {pts}
              </p>
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>{type}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
