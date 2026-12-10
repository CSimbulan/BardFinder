"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CityIllustration, LogoMark, OnboardingBackdrop, Wordmark } from "./brand-art";
import { Notice, primaryButtonStyle, secondaryButtonStyle } from "./auth-ui";

// The signed-out landing screen, carried over from the old app's Onboarding page. The only
// change: "Continue with Google" became BardFinder's own Create Account and Sign In.

const FEATURES = [
  {
    icon: "🗺️",
    title: "Live Music Map",
    desc: "See every venue playing live music in Toronto right now on an interactive map",
  },
  {
    icon: "📷",
    title: "QR Check-ins",
    desc: "Scan at the door to earn points, level up your character, and track your shows",
  },
  {
    icon: "👥",
    title: "Friends & Social",
    desc: "See which shows your friends are going to and compare trophies",
  },
  {
    icon: "📍",
    title: "Your Location Stays Private",
    desc: "Only you see where you are. Want friends to find you at a show? Turn on Share My Location in Settings (it's off until you do)",
  },
  {
    icon: "🎭",
    title: "Your Character",
    desc: "Build a pixel character, pick your fave genres, unlock gear and emotes",
  },
];

/** `accountDeleted`: just deleted their account in Settings, so say it's done. */
export function Onboarding({ accountDeleted = false }: { accountDeleted?: boolean }) {
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(timer);
  }, []);

  const feature = FEATURES[step]!;

  return (
    <OnboardingBackdrop>
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          maxWidth: 420,
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(28px)",
          transition: "all 0.7s cubic-bezier(0.22,1,0.36,1)",
        }}
      >
        {/* Logo + wordmark */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <LogoMark size={64} />
          <Wordmark />
        </div>

        {accountDeleted && (
          <div style={{ marginBottom: 16 }}>
            <Notice tone="success">Your account and everything in it were deleted.</Notice>
          </div>
        )}

        {/* City illustration */}
        <div
          style={{
            marginBottom: 20,
            borderRadius: "1.5rem",
            overflow: "hidden",
            border: "1px solid rgba(34,211,238,0.15)",
            boxShadow: "0 0 40px rgba(34,211,238,0.08)",
          }}
        >
          <CityIllustration />
        </div>

        {/* Features carousel */}
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              background: "rgba(255,255,255,0.04)",
              backdropFilter: "blur(12px)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "1.25rem",
              padding: "16px 20px",
              marginBottom: 12,
              minHeight: 72,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div style={{ fontSize: "2rem", flexShrink: 0 }}>{feature.icon}</div>
            <div style={{ textAlign: "left" }}>
              <p
                style={{
                  fontFamily: "Poppins,sans-serif",
                  fontWeight: 800,
                  color: "white",
                  margin: "0 0 3px",
                  fontSize: "0.95rem",
                }}
              >
                {feature.title}
              </p>
              <p
                style={{
                  color: "rgba(255,255,255,0.45)",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                {feature.desc}
              </p>
            </div>
          </div>
          {/* Dots */}
          <div style={{ display: "flex", justifyContent: "center", gap: 6 }}>
            {FEATURES.map((f, i) => (
              <button
                key={f.title}
                type="button"
                aria-label={f.title}
                aria-pressed={i === step}
                onClick={() => setStep(i)}
                style={{
                  width: i === step ? 20 : 6,
                  height: 6,
                  borderRadius: 999,
                  background: i === step ? "#22d3ee" : "rgba(255,255,255,0.2)",
                  border: "none",
                  cursor: "pointer",
                  transition: "all 0.3s",
                  padding: 0,
                }}
              />
            ))}
          </div>
        </div>

        {/* Free badge */}
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
          <div
            style={{
              background: "rgba(34,197,94,0.15)",
              border: "1px solid rgba(34,197,94,0.35)",
              borderRadius: 999,
              padding: "6px 18px",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span style={{ color: "#86efac", fontWeight: 800, fontSize: "13px" }}>
              ✓ The basics are free for everyone
            </span>
          </div>
        </div>

        {/* Calls to action */}
        <Link href="/signup" style={{ ...primaryButtonStyle, marginBottom: 10 }}>
          Create Account — It&apos;s Free
        </Link>
        <Link href="/signin" style={{ ...secondaryButtonStyle, marginBottom: 12 }}>
          Sign In
        </Link>

        <p style={{ color: "rgba(255,255,255,0.2)", fontSize: "11px", lineHeight: 1.6 }}>
          Free to start · Toronto
        </p>
      </div>
    </OnboardingBackdrop>
  );
}
