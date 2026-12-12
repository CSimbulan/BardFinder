"use client";

import { useEffect, useRef, useState } from "react";

// The welcome tutorial, carried over from the old app's Tutorial: a bottom sheet with one step
// per part of the app. Each step lists what you can do for free; the last step says that the
// basics stay free and some extras may cost later. Shown once on the map (the account remembers it), and again
// from Settings.

type Step = {
  emoji: string;
  title: string;
  desc: string;
  tip: string;
  /** The step's accent colour (dots, ring, tip). */
  color: string;
  /** A darker shade of it behind the white Next text (at least 4.5:1). */
  button: string;
  can: string[];
};

export const TUTORIAL_STEPS: Step[] = [
  {
    emoji: "🗺️",
    title: "Find Live Music Tonight",
    desc: "The map shows Toronto's venues, tonight's shows and buskers playing right now. Tap any pin to see who's playing.",
    tip: "On Shows, search a band, venue or street, type a show's link code, or tap 📷 to scan a poster",
    color: "#2f6584",
    button: "#9cc6e6",
    can: [
      "See every venue on the map",
      "Find buskers playing right now",
      "Browse tonight's shows on the Shows page",
      "Open a show from a poster or a post's link",
      "Say you're going and see which friends are",
    ],
  },
  {
    emoji: "📷",
    title: "Check In & Earn Points",
    desc: "At a show, scan the venue's BardFinder QR code at the door, or check in by location when you're there. You earn points, level up and get coins.",
    tip: "Check-ins open when doors open and close when the show ends, one per venue a day",
    color: "#5a4a94",
    button: "#b9a6e3",
    can: [
      "Check in with the venue's QR code or your location",
      "Level up and earn a coin each level",
      "Collect trophies for the shows you go to",
    ],
  },
  {
    emoji: "🎭",
    title: "Your Character",
    desc: "Your character walks the map with you. Spend your points and coins in the Store on gear to change your look.",
    tip: "Change your look any time from your profile",
    color: "#8a6410",
    button: "#efb187",
    can: [
      "Customize your look",
      "Buy hats, outfits and more in the Store",
      "Show up on the map as you explore",
    ],
  },
  {
    emoji: "🎵",
    title: "Buskers",
    desc: "Performing on the street? Go live on the map so people can find you. Spot a busker? Pin them so others can catch the set.",
    tip: "Busker pins disappear by themselves after a few hours",
    color: "#a8436b",
    button: "#eea6bd",
    can: [
      "Go live as a busker, with a tip link",
      "Pin buskers you spot",
      "See who's playing near you",
    ],
  },
  {
    emoji: "⚡",
    title: "Quests & Streaks",
    desc: "Quick quests every day, and bigger ones each week and month for going out to shows. Go out week after week to keep your streak going.",
    tip: "Daily quests reset at midnight, weekly ones on Sunday",
    color: "#2f7048",
    button: "#a6d9b9",
    can: [
      "Daily quests: drop by, change your outfit, plan a night out",
      "Weekly and monthly quests for going to shows",
      "Weekly streaks",
      "Trophies to collect",
    ],
  },
  {
    emoji: "🎸",
    title: "For Bands & Venues",
    desc: "Make an artist profile so organisers can invite you to their lineups. Run a venue? Claim it to put on shows and book bands.",
    tip: "Find your Artist Profile in the More menu",
    color: "#a2541f",
    button: "#efb187",
    can: [
      "An artist page with your music links",
      "Get invited to show lineups, with set times",
      "Join with an organiser's invite code or QR code",
      "Apply to open slots that venues post",
      "Add a venue that's missing from the map",
      "Your own short link to share, for your band or venue",
    ],
  },
  {
    emoji: "✅",
    title: "Free to Use",
    desc: "Everything you need is free: finding music, checking in, your character, quests, friends and the tools for bands and venues. Some extras, like special gear and pro tools, may be paid upgrades.",
    tip: "No credit card needed. Just go out and listen.",
    color: "#2f7048",
    button: "#a6d9b9",
    can: [
      "Map, venues and shows",
      "Check-ins and points",
      "Your character and the Store",
      "Buskers, friends and quests",
      "Artist profiles and lineups",
    ],
  },
];

/** The tutorial sheet. `onDone` runs when they finish or skip (or press Escape). */
export function Tutorial({ open, onDone }: { open: boolean; onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const current = TUTORIAL_STEPS[step]!;
  const isLast = step === TUTORIAL_STEPS.length - 1;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const finish = () => {
    ref.current?.close();
    setStep(0);
  };

  return (
    <dialog
      ref={ref}
      className="bf-sheet"
      aria-labelledby="tutorial-title"
      onClose={onDone}
      style={{ borderColor: `${current.color}40`, padding: "1.75rem 1.5rem 2rem" }}
    >
      {/* Top glow */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          top: 0,
          left: "20%",
          right: "20%",
          height: 2,
          background: `linear-gradient(90deg,transparent,${current.color},transparent)`,
          borderRadius: 999,
        }}
      />

      {/* Step dots */}
      <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 20 }}>
        {TUTORIAL_STEPS.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-label={`Step ${i + 1}: ${s.title}`}
            aria-current={i === step ? "step" : undefined}
            onClick={() => setStep(i)}
            style={{
              width: i === step ? 20 : 6,
              height: 6,
              padding: 0,
              border: "none",
              borderRadius: 999,
              background: i <= step ? current.color : "#5d5163",
              transition: "all 0.3s",
              cursor: "pointer",
              boxShadow: i === step ? `0 0 8px ${current.color}` : "none",
            }}
          />
        ))}
      </div>

      {/* Emoji and title */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div
          aria-hidden
          style={{
            width: 72,
            height: 72,
            borderRadius: "50%",
            margin: "0 auto 14px",
            background: `linear-gradient(135deg,${current.color}30,${current.color}10)`,
            border: `2px solid ${current.color}50`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "2.2rem",
            boxShadow: `0 0 30px ${current.color}25`,
          }}
        >
          {current.emoji}
        </div>
        <h2
          id="tutorial-title"
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.3rem",
            margin: "0 0 8px",
            lineHeight: 1.2,
          }}
        >
          {current.title}
        </h2>
        <p
          style={{
            color: "#241c2b",
            fontSize: "13px",
            lineHeight: 1.7,
            margin: "0 0 12px",
          }}
        >
          {current.desc}
        </p>
        <div
          style={{
            background: `${current.color}10`,
            border: `1px solid ${current.color}25`,
            borderRadius: "0.875rem",
            padding: "8px 12px",
          }}
        >
          <p style={{ color: current.color, fontSize: "12px", margin: 0, fontWeight: 600 }}>
            💡 {current.tip}
          </p>
        </div>
      </div>

      {/* What you can do */}
      <div
        style={{
          background: "rgba(166,217,185,0.06)",
          border: "2px solid #241c2b",
          borderRadius: "1rem",
          padding: "12px 14px",
          marginBottom: 20,
        }}
      >
        <p
          style={{
            color: "#2f7048",
            fontSize: "10px",
            fontWeight: 700,
            letterSpacing: "0.12em",
            margin: "0 0 8px",
          }}
        >
          ✓ FREE FOR EVERYONE
        </p>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {current.can.map((item) => (
            <li
              key={item}
              style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}
            >
              <span aria-hidden style={{ color: "#2f7048", fontSize: "12px", flexShrink: 0 }}>
                ✓
              </span>
              <span style={{ color: "#241c2b", fontSize: "12px" }}>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Buttons */}
      <div style={{ display: "flex", gap: 10 }}>
        <button
          type="button"
          onClick={finish}
          style={{
            flex: 1,
            padding: "13px",
            background: "#fbf4e3",
            border: "2px solid #241c2b",
            borderRadius: 999,
            color: "#241c2b",
            fontWeight: 700,
            fontSize: "14px",
            cursor: "pointer",
          }}
        >
          Skip
        </button>
        <button
          type="button"
          onClick={() => (isLast ? finish() : setStep(step + 1))}
          style={{
            flex: 2,
            padding: "13px",
            background: current.button,
            border: "none",
            borderRadius: 999,
            color: "#241c2b",
            fontWeight: 800,
            fontSize: "14px",
            cursor: "pointer",
            fontFamily: "'Space Mono', monospace",
            boxShadow: `0 6px 20px ${current.color}35`,
          }}
        >
          {isLast ? "Let's Go!" : "Next"}
        </button>
      </div>
      <p
        style={{
          color: "#5d5163",
          fontSize: "11px",
          textAlign: "center",
          margin: "10px 0 0",
        }}
      >
        {step + 1} of {TUTORIAL_STEPS.length}
      </p>
    </dialog>
  );
}
