"use client";

import { useQuery } from "@apollo/client/react";
import { HostStamp } from "@/client/components/HostStamp";
import { HOSTING_TROPHIES, type HostLevel } from "@/lib/hosting";
import type { ReactNode } from "react";
import { PageHeader } from "@/client/components/PageHeader";
import { ME_QUERY, MY_HOST_RECORD_QUERY } from "@/client/operations";
import { ACHIEVEMENTS } from "@/lib/progress";

// The Trophy Room, carried over from the old app's Achievements page with its drawn badges.

/** The shapes inside each badge, in white over the coloured circle. */
function badgeArt(type: string, color: string, on: boolean): ReactNode {
  const o = (lit: number, dim: number) => (on ? lit : dim);
  switch (type) {
    case "encore": // flame
      return (
        <>
          <path
            d="M32 14 C32 14 24 22 24 30 C24 38 28 42 32 44 C36 42 40 38 40 30 C40 22 32 14 32 14Z"
            fill="#241c2b"
            opacity={o(0.9, 0.2)}
          />
          <path
            d="M32 26 C32 26 28 30 28 34 C28 38 30 40 32 42 C34 40 36 38 36 34 C36 30 32 26 32 26Z"
            fill={on ? color : "#5d5163"}
            opacity={o(0.8, 0.3)}
          />
        </>
      );
    case "headliner": // microphone
      return (
        <>
          <rect x="27" y="14" width="10" height="18" rx="5" fill="#241c2b" opacity={o(0.9, 0.2)} />
          <path
            d="M22 28 C22 34 26 38 32 38 C38 38 42 34 42 28"
            stroke="#241c2b"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            opacity={o(0.9, 0.2)}
          />
          <rect x="30" y="38" width="4" height="8" rx="2" fill="#241c2b" opacity={o(0.9, 0.2)} />
          <rect x="24" y="46" width="16" height="3" rx="1.5" fill="#241c2b" opacity={o(0.9, 0.2)} />
        </>
      );
    case "superfan": // star
      return (
        <polygon
          points="32,14 36,26 49,26 39,34 43,47 32,39 21,47 25,34 15,26 28,26"
          fill="#241c2b"
          opacity={o(0.9, 0.2)}
        />
      );
    case "local_legend": // trophy cup
      return (
        <>
          <path
            d="M22 14 L22 34 C22 40 27 44 32 44 C37 44 42 40 42 34 L42 14 Z"
            fill="#241c2b"
            opacity={o(0.9, 0.2)}
          />
          <path
            d="M22 18 C18 18 16 22 16 26 C16 30 18 34 22 34"
            stroke="#241c2b"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            opacity={o(0.7, 0.15)}
          />
          <path
            d="M42 18 C46 18 48 22 48 26 C48 30 46 34 42 34"
            stroke="#241c2b"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            opacity={o(0.7, 0.15)}
          />
          <rect x="29" y="44" width="6" height="6" rx="1" fill="#241c2b" opacity={o(0.9, 0.2)} />
          <rect x="22" y="50" width="20" height="3" rx="1.5" fill="#241c2b" opacity={o(0.9, 0.2)} />
        </>
      );
    case "music_maven": // crown
      return (
        <>
          {on && <circle cx="32" cy="32" r="28" fill="none" stroke="#5d5163" strokeWidth="1" />}
          <path
            d="M14 40 L20 22 L32 34 L44 22 L50 40 Z"
            fill="#241c2b"
            opacity={o(0.9, 0.2)}
            filter={on ? "url(#crown-glow)" : undefined}
          />
          <circle cx="20" cy="22" r="3" fill="#241c2b" opacity={o(1, 0.2)} />
          <circle cx="32" cy="34" r="3" fill="#241c2b" opacity={o(1, 0.2)} />
          <circle cx="44" cy="22" r="3" fill="#241c2b" opacity={o(1, 0.2)} />
          <rect x="14" y="40" width="36" height="5" rx="2" fill="#241c2b" opacity={o(0.9, 0.2)} />
        </>
      );
    default: // first_show: a music note
      return (
        <>
          {on && <circle cx="32" cy="32" r="30" fill="none" stroke="#5d5163" strokeWidth="1" />}
          <rect x="30" y="16" width="3" height="22" rx="1.5" fill="#241c2b" opacity={o(1, 0.3)} />
          <rect x="30" y="16" width="12" height="3" rx="1.5" fill="#241c2b" opacity={o(1, 0.3)} />
          <ellipse cx="28" cy="37" rx="6" ry="4" fill="#241c2b" opacity={o(1, 0.3)} />
          <rect x="39" y="21" width="3" height="3" rx="1.5" fill="#241c2b" opacity={o(1, 0.3)} />
          <ellipse cx="41" cy="40" rx="5" ry="3.5" fill="#241c2b" opacity={o(1, 0.3)} />
        </>
      );
  }
}

function TrophyBadge({
  type,
  unlocked,
  color,
  size = 64,
}: {
  type: string;
  unlocked: boolean;
  color: string;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={`g-${type}`} cx="50%" cy="30%">
          <stop offset="0%" stopColor={color} stopOpacity="0.9" />
          <stop offset="100%" stopColor={color} stopOpacity="0.4" />
        </radialGradient>
        {type === "music_maven" && unlocked && (
          <filter id="crown-glow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>
      <circle cx="32" cy="32" r="30" fill={unlocked ? `url(#g-${type})` : "#5d5163"} />
      <circle
        cx="32"
        cy="32"
        r="30"
        fill="none"
        stroke={unlocked ? color : "#5d5163"}
        strokeWidth="2"
      />
      {badgeArt(type, color, unlocked)}
    </svg>
  );
}

export function TrophyRoom() {
  const { data } = useQuery(ME_QUERY);
  const attended = data?.me?.profile?.checkInCount ?? 0;
  const earned = ACHIEVEMENTS.filter((a) => attended >= a.req);

  return (
    <div className="page-enter" style={{ padding: "0 0 6rem", maxWidth: 700, margin: "0 auto" }}>
      <PageHeader title="Trophy Room" />

      <div style={{ padding: "1rem" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ marginBottom: 16, display: "flex", justifyContent: "center" }}>
            <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">
              <defs>
                <radialGradient id="trophy-grad" cx="50%" cy="30%">
                  <stop offset="0%" stopColor="#f2d184" />
                  <stop offset="100%" stopColor="#efb187" />
                </radialGradient>
              </defs>
              <circle
                cx="40"
                cy="40"
                r="38"
                fill="rgba(138,100,16,0.1)"
                stroke="rgba(138,100,16,0.3)"
                strokeWidth="2"
              />
              <path
                d="M24 18 L24 46 C24 54 31 58 40 58 C49 58 56 54 56 46 L56 18 Z"
                fill="url(#trophy-grad)"
              />
              <path
                d="M24 24 C18 24 14 29 14 35 C14 41 18 46 24 46"
                stroke="#8a6410"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d="M56 24 C62 24 66 29 66 35 C66 41 62 46 56 46"
                stroke="#8a6410"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
              <rect x="36" y="58" width="8" height="9" rx="2" fill="#8a6410" />
              <rect x="26" y="67" width="28" height="5" rx="2.5" fill="#8a6410" />
              <polygon
                points="40,26 42,33 49,33 44,37 46,44 40,40 34,44 36,37 31,33 38,33"
                fill="#241c2b"
              />
            </svg>
          </div>
          <p style={{ color: "#5d5163", fontSize: "13px", margin: "0 0 16px" }}>
            {earned.length} of {ACHIEVEMENTS.length} unlocked
          </p>
          <div style={{ maxWidth: 280, margin: "0 auto" }}>
            <div className="xp-bar">
              <div
                className="xp-bar-fill"
                style={{ width: `${(earned.length / ACHIEVEMENTS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
            gap: 16,
          }}
        >
          {ACHIEVEMENTS.map((a) => {
            const unlocked = attended >= a.req;
            const progress = Math.min(attended / a.req, 1);
            return (
              <div
                key={a.type}
                style={{
                  background: unlocked
                    ? `linear-gradient(145deg, ${a.color}18 0%, rgba(251,244,227,0.95) 100%)`
                    : "rgba(251,244,227,0.7)",
                  border: `1px solid ${unlocked ? `${a.color}50` : "#5d5163"}`,
                  borderRadius: "1.5rem",
                  padding: "1.5rem 1rem",
                  textAlign: "center",
                  boxShadow: unlocked ? `0 8px 32px ${a.color}20, inset 0 1px 0 #5d5163` : "none",
                  transition: "all 0.3s",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {unlocked && (
                  <div
                    style={{
                      position: "absolute",
                      top: 10,
                      left: "50%",
                      transform: "translateX(-50%)",
                      width: 60,
                      height: 60,
                      borderRadius: "50%",
                      background: a.color,
                      filter: "blur(20px)",
                      opacity: 0.25,
                      pointerEvents: "none",
                    }}
                  />
                )}
                <div style={{ position: "relative", marginBottom: 12 }}>
                  <TrophyBadge type={a.type} unlocked={unlocked} color={a.color} size={72} />
                </div>
                <h2
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    fontWeight: 800,
                    color: unlocked ? "#241c2b" : "#5d5163",
                    margin: "0 0 4px",
                    fontSize: "0.95rem",
                  }}
                >
                  {a.title}
                </h2>
                <p
                  style={{
                    fontSize: "11px",
                    color: "#5d5163",
                    margin: "0 0 12px",
                    lineHeight: 1.4,
                  }}
                >
                  {a.desc}
                </p>
                {unlocked ? (
                  <span
                    style={{
                      background: `${a.color}20`,
                      border: `1px solid ${a.color}50`,
                      borderRadius: 999,
                      padding: "4px 12px",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: a.color,
                    }}
                  >
                    ✓ Unlocked
                  </span>
                ) : (
                  <div>
                    <div className="xp-bar" style={{ marginBottom: 6 }}>
                      <div
                        className="xp-bar-fill"
                        style={{
                          width: `${progress * 100}%`,
                          background: `linear-gradient(90deg,${a.color},${a.color}88)`,
                        }}
                      />
                    </div>
                    <p style={{ fontSize: "10px", color: "#5d5163", margin: 0 }}>
                      {attended} / {a.req} shows
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <HostingRow />
      </div>
    </div>
  );
}

/** Hosting trophies: only once they've hosted (or have the stamp), so fans don't see a wall of locks. */
function HostingRow() {
  const { data } = useQuery(MY_HOST_RECORD_QUERY);
  const record = data?.myHostRecord;
  if (!record || (record.goodShows === 0 && record.level === "NEW")) return null;
  const level = record.level as HostLevel;
  const r = { ...record, level, lateCancels: 0 };
  return (
    <section style={{ marginTop: 32 }}>
      <h2
        style={{
          fontFamily: "'Space Mono', monospace",
          fontWeight: 900,
          fontSize: "1.05rem",
          color: "#241c2b",
          margin: "0 0 4px",
        }}
      >
        Hosting
      </h2>
      <p style={{ fontSize: "12px", color: "#5d5163", margin: "0 0 14px" }}>
        {record.goodShows} good {record.goodShows === 1 ? "show" : "shows"} · {record.people} people
        {level === "TRUSTED" && " · Trusted: your shows go live right away"}
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
          gap: 16,
        }}
      >
        {HOSTING_TROPHIES.map((t) => {
          const unlocked = t.earned(r);
          return (
            <div
              key={t.type}
              style={{
                background: unlocked ? "rgba(242,209,132,0.35)" : "rgba(251,244,227,0.7)",
                border: `2px solid ${unlocked ? "#241c2b" : "#5d5163"}`,
                borderRadius: "1.5rem",
                padding: "1.25rem 1rem",
                textAlign: "center",
                opacity: unlocked ? 1 : 0.7,
              }}
            >
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
                {t.type === "approved_host" && unlocked ? (
                  <HostStamp size={64} />
                ) : (
                  <span
                    aria-hidden
                    style={{ fontSize: "2.4rem", filter: unlocked ? "none" : "grayscale(1)" }}
                  >
                    {t.icon}
                  </span>
                )}
              </div>
              <h3 style={{ margin: "0 0 4px", fontSize: "0.9rem", color: "#241c2b" }}>{t.title}</h3>
              <p style={{ margin: 0, fontSize: "11px", color: "#5d5163" }}>
                {unlocked ? "✓ Unlocked" : t.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
