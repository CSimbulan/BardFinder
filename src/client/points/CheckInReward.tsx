"use client";

import { useEffect, useRef, useState } from "react";
import { soundCheckIn, soundLevelUp, soundXP } from "@/client/sounds";
import type { CheckInRewardFieldsFragment } from "@/gql/graphql";
import { SHOWS_PER_LEVEL } from "@/lib/progress";

// The celebration after a check-in, carried over from the old app's CheckInReward.jsx: confetti,
// the points, the level bar and floating "+XP" numbers. The numbers now come from the server's
// answer. Changes: the level-up banner shows the coin it earns, the bar fills up on a level-up
// (it used to run backwards), "N shows to Lvl X" names the next level, and confetti is skipped
// with reduced motion.

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Falling confetti on a full-screen canvas while `active`. */
function useConfetti(canvasRef: React.RefObject<HTMLCanvasElement | null>, active: boolean) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas || reducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const COLORS = ["#22d3ee", "#a855f7", "#ec4899", "#fbbf24", "#22c55e", "#f97316", "#3b82f6"];
    const particles = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 4,
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 8,
      w: 6 + Math.random() * 8,
      h: 3 + Math.random() * 5,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
    }));

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        if (p.y > canvas.height + 20) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, 1 - p.y / canvas.height);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [canvasRef, active]);
}

/** A number counting up from `from` to `to`. */
function Counter({ from, to, duration = 1200 }: { from: number; to: number; duration?: number }) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (to - from) * ease));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, duration]);
  return <>{value.toLocaleString()}</>;
}

/** The level bar, filling from the old progress to the new. */
function XPBar({
  from,
  to,
  level,
  newLevel,
  showsLeft,
}: {
  from: number;
  to: number;
  level: number;
  newLevel: number;
  showsLeft: number;
}) {
  const [width, setWidth] = useState(from);
  const leveledUp = newLevel > level;

  useEffect(() => {
    let raf = 0;
    const timer = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min((now - start) / 1000, 1);
        const ease = 1 - Math.pow(1 - t, 2);
        setWidth(from + (to - from) * ease);
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, 600);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [from, to]);

  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", fontWeight: 700 }}>
          {leveledUp ? `LEVEL ${level} → ${newLevel}` : `LEVEL ${level}`}
        </span>
        <span style={{ color: "#22d3ee", fontSize: "11px", fontWeight: 700 }}>
          {showsLeft} shows to Lvl {newLevel + 1}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Progress to the next level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(to)}
        style={{
          height: 10,
          background: "rgba(255,255,255,0.08)",
          borderRadius: 999,
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div
          style={{
            height: "100%",
            borderRadius: 999,
            width: `${Math.min(width, 100)}%`,
            background: leveledUp
              ? "linear-gradient(90deg,#fbbf24,#f59e0b)"
              : "linear-gradient(90deg,#22d3ee,#3b82f6)",
            boxShadow: leveledUp
              ? "0 0 12px rgba(251,191,36,0.6)"
              : "0 0 12px rgba(34,211,238,0.5)",
          }}
        />
      </div>
    </div>
  );
}

/** "+N XP" numbers that float up from the middle of the screen and fade. */
function FloatingXP({ text, count }: { text: string; count: number }) {
  const [numbers, setNumbers] = useState<{ id: number; x: number; y: number }[]>([]);
  useEffect(() => {
    const timers = Array.from({ length: count }, (_, i) =>
      window.setTimeout(
        () =>
          setNumbers((prev) => [
            ...prev,
            {
              id: i,
              x: window.innerWidth * 0.5 + (Math.random() - 0.5) * 80,
              y: window.innerHeight * 0.5 + (Math.random() - 0.5) * 40,
            },
          ]),
        600 + i * 200,
      ),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [count]);
  return (
    <>
      {numbers.map((n) => (
        <div
          key={n.id}
          aria-hidden="true"
          className="bf-float-xp"
          onAnimationEnd={() => setNumbers((prev) => prev.filter((x) => x.id !== n.id))}
          style={{
            position: "fixed",
            left: n.x,
            top: n.y,
            color: "#fbbf24",
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            fontSize: "18px",
            pointerEvents: "none",
            zIndex: 10000,
            textShadow: "0 0 10px #fbbf24",
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </div>
      ))}
    </>
  );
}

export function CheckInReward({
  reward,
  onDismiss,
}: {
  reward: CheckInRewardFieldsFragment;
  onDismiss: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [show, setShow] = useState(false);
  const [showXP, setShowXP] = useState(false);
  const [pulse, setPulse] = useState(false);

  const { points, previousPoints, checkInCount, previousLevel, level, coinsEarned } = reward;
  const leveledUp = level > previousLevel;
  const shownInLevel = checkInCount % SHOWS_PER_LEVEL;
  const prevXP = ((Math.max(0, checkInCount - 1) % SHOWS_PER_LEVEL) / SHOWS_PER_LEVEL) * 100;
  const newXP = leveledUp ? 100 : (shownInLevel / SHOWS_PER_LEVEL) * 100;
  const showsLeft = SHOWS_PER_LEVEL - shownInLevel;

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setShow(true), 50),
      window.setTimeout(() => setPulse(true), 300),
      window.setTimeout(() => {
        setShowXP(true);
        if (leveledUp) soundLevelUp();
        else soundCheckIn();
      }, 400),
      window.setTimeout(() => soundXP(), 800),
    ];
    navigator.vibrate?.([50, 30, 50]);
    buttonRef.current?.focus();
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [leveledUp]);

  useConfetti(canvasRef, show);

  const dismiss = () => {
    setShow(false);
    window.setTimeout(onDismiss, 300);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-reward-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "rgba(5,5,20,0.95)",
        opacity: show ? 1 : 0,
        transition: "opacity 0.3s",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1 }}
      />
      <FloatingXP text={`+${Math.round(points / 3)} XP`} count={3} />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          background: "rgba(10,10,30,0.98)",
          border: "1px solid rgba(34,211,238,0.3)",
          borderRadius: "2rem",
          padding: "2.5rem 2rem",
          maxWidth: 360,
          width: "100%",
          textAlign: "center",
          boxShadow:
            "0 0 0 1px rgba(34,211,238,0.1), 0 24px 80px rgba(0,0,0,0.8), 0 0 80px rgba(34,211,238,0.08)",
          transform: show ? "scale(1) translateY(0)" : "scale(0.9) translateY(20px)",
          transition: "transform 0.4s cubic-bezier(0.22,1,0.36,1)",
        }}
      >
        {/* Top glow line */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "10%",
            right: "10%",
            height: 2,
            background: "linear-gradient(90deg,transparent,#22d3ee,transparent)",
            borderRadius: 999,
          }}
        />

        {/* Check mark burst */}
        <div
          aria-hidden="true"
          className={show ? "bf-spin-in" : undefined}
          style={{
            width: 90,
            height: 90,
            borderRadius: "50%",
            background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 20px",
            fontSize: "2.8rem",
            color: "white",
            boxShadow: pulse
              ? "0 0 0 20px rgba(34,211,238,0.08), 0 0 60px rgba(34,211,238,0.3)"
              : "0 0 0 0 rgba(34,211,238,0)",
            transition: "box-shadow 0.6s cubic-bezier(0.22,1,0.36,1)",
          }}
        >
          ✓
        </div>

        <p
          style={{
            color: "rgba(255,255,255,0.45)",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.2em",
            margin: "0 0 6px",
          }}
        >
          CHECKED IN AT
        </p>
        <h2
          id="checkin-reward-title"
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "1.4rem",
            margin: "0 0 24px",
            lineHeight: 1.2,
          }}
        >
          {reward.venueName}
        </h2>

        {/* Points earned */}
        <div
          style={{
            background: "linear-gradient(135deg,rgba(251,191,36,0.15),rgba(245,158,11,0.08))",
            border: "1px solid rgba(251,191,36,0.3)",
            borderRadius: "1.25rem",
            padding: "16px",
            marginBottom: 20,
          }}
        >
          <p
            style={{
              color: "rgba(255,255,255,0.4)",
              fontSize: "10px",
              fontWeight: 700,
              letterSpacing: "0.15em",
              margin: "0 0 6px",
            }}
          >
            POINTS EARNED
          </p>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <span
              style={{
                fontSize: "3rem",
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                WebkitTextFillColor: "transparent",
                lineHeight: 1,
              }}
            >
              +{points}
            </span>
            <div style={{ textAlign: "left" }}>
              <p style={{ color: "#fbbf24", fontWeight: 700, margin: 0, fontSize: "13px" }}>pts</p>
              <p style={{ color: "rgba(255,255,255,0.35)", margin: 0, fontSize: "11px" }}>
                Total: <Counter from={previousPoints} to={previousPoints + points} />
              </p>
            </div>
          </div>
        </div>

        {/* Level up banner */}
        {leveledUp && (
          <div
            className="bf-pop-in"
            style={{
              background: "linear-gradient(135deg,rgba(251,191,36,0.2),rgba(245,158,11,0.15))",
              border: "1px solid rgba(251,191,36,0.5)",
              borderRadius: "1rem",
              padding: "12px",
              marginBottom: 16,
            }}
          >
            <p
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                color: "#fbbf24",
                fontSize: "1.1rem",
                margin: 0,
              }}
            >
              🎉 LEVEL UP! → {level}
              {coinsEarned > 0 && (
                <span style={{ color: "#d8b4fe", marginLeft: 10, whiteSpace: "nowrap" }}>
                  +{coinsEarned} 💎
                </span>
              )}
            </p>
          </div>
        )}

        {/* XP bar */}
        {showXP && (
          <div className="bf-fade-up" style={{ marginBottom: 24 }}>
            <XPBar
              from={prevXP}
              to={newXP}
              level={previousLevel}
              newLevel={level}
              showsLeft={showsLeft}
            />
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: "11px", marginTop: 6 }}>
              Show #{checkInCount} attended 🎵
            </p>
          </div>
        )}

        <button
          ref={buttonRef}
          type="button"
          onClick={dismiss}
          className="bf-press"
          style={{
            width: "100%",
            padding: "14px",
            background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
            border: "none",
            borderRadius: 999,
            color: "white",
            fontWeight: 800,
            fontSize: "15px",
            cursor: "pointer",
            fontFamily: "Poppins,sans-serif",
            boxShadow: "0 8px 24px rgba(34,211,238,0.35)",
          }}
        >
          Let&apos;s go! 🎸
        </button>
      </div>
    </div>
  );
}
