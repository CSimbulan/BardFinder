"use client";

import { Check, Map, QrCode, ShieldCheck, Shirt, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CityIllustration, LogoMark, OnboardingBackdrop, Wordmark } from "./brand-art";
import { Notice, primaryButtonStyle, secondaryButtonStyle } from "./auth-ui";

// The signed-out landing screen in the H style: wordmark, the floating-island scene, a feature
// card you can page through, and Create Account / Sign In.

const FEATURES: { icon: LucideIcon; color: string; title: string; desc: string }[] = [
  {
    icon: Map,
    color: "#9cc6e6",
    title: "Live Music Map",
    desc: "See every venue playing live music in Toronto right now on an interactive map",
  },
  {
    icon: QrCode,
    color: "#f2d184",
    title: "QR Check-ins",
    desc: "Scan at the door to earn points, level up your character, and track your shows",
  },
  {
    icon: Users,
    color: "#eea6bd",
    title: "Friends & Social",
    desc: "See which shows your friends are going to and compare trophies",
  },
  {
    icon: ShieldCheck,
    color: "#a6d9b9",
    title: "Your Location Stays Private",
    desc: "Only you see where you are. Want friends to find you at a show? Turn on Share My Location in Settings (it's off until you do)",
  },
  {
    icon: Shirt,
    color: "#b9a6e3",
    title: "Your Character",
    desc: "Build a pixel character, pick your fave genres, unlock gear and emotes",
  },
];

/**
 * `accountDeleted`: just deleted their account in Settings, so say it's done. `signUpsOpen` is
 * false on the test site (staging), which only offers Sign In.
 */
export function Onboarding({
  accountDeleted = false,
  signUpsOpen = true,
}: {
  accountDeleted?: boolean;
  signUpsOpen?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(timer);
  }, []);

  const feature = FEATURES[step]!;
  const FeatureIcon = feature.icon;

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
            <Notice tone="success">
              Your account was deleted. Changed your mind? Email us within 30 days to restore it.
            </Notice>
          </div>
        )}

        {/* City illustration */}
        <div className="h-stk" style={{ marginBottom: 18, overflow: "hidden", padding: 0 }}>
          <CityIllustration />
        </div>

        {/* Features carousel */}
        <div style={{ marginBottom: 16 }}>
          <div
            className="h-stk"
            style={{
              padding: "14px 16px",
              marginBottom: 12,
              minHeight: 72,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                flexShrink: 0,
                borderRadius: 12,
                border: "2.5px solid #241c2b",
                background: feature.color,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FeatureIcon size={24} strokeWidth={2.2} aria-hidden />
            </div>
            <div style={{ textAlign: "left" }}>
              <p
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 800,
                  color: "#241c2b",
                  margin: "0 0 3px",
                  fontSize: "0.95rem",
                }}
              >
                {feature.title}
              </p>
              <p
                style={{
                  color: "#5d5163",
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
                  width: i === step ? 22 : 10,
                  height: 10,
                  borderRadius: 999,
                  background: i === step ? "#241c2b" : "#fbf4e3",
                  border: "2px solid #241c2b",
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
          <span className="h-chip" style={{ background: "#a6d9b9", cursor: "default" }}>
            <Check size={15} strokeWidth={3} aria-hidden /> The basics are free for everyone
          </span>
        </div>

        {/* Calls to action */}
        {signUpsOpen ? (
          <>
            <Link href="/signup" style={{ ...primaryButtonStyle, marginBottom: 10 }}>
              Create Account — It&apos;s Free
            </Link>
            <Link href="/signin" style={{ ...secondaryButtonStyle, marginBottom: 12 }}>
              Sign In
            </Link>
          </>
        ) : (
          <Link href="/signin" style={{ ...primaryButtonStyle, marginBottom: 12 }}>
            Sign In
          </Link>
        )}

        <p style={{ color: "#5d5163", fontSize: "11px", lineHeight: 1.6 }}>
          Free to start · Toronto
        </p>
      </div>
    </OnboardingBackdrop>
  );
}
