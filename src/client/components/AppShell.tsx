"use client";

import { useQuery } from "@apollo/client/react";
import { Calendar, Compass, Map, MoreHorizontal, User, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ME_QUERY } from "@/client/operations";

// The signed-in app's frame: the bottom nav (with the big Map button in the middle) and the More
// drawer, carried over from the old app's Layout and RightDrawer. One change for Firefox: the nav
// no longer blurs the map behind it (blur is slow without a graphics card), so its background is
// a little more solid instead.

const NAV = [
  { label: "Discover", icon: Compass, path: "/discover" },
  { label: "Events", icon: Calendar, path: "/my-events" },
  { label: "Map", icon: Map, path: "/", center: true },
  { label: "Friends", icon: Users, path: "/friends" },
  { label: "Profile", icon: User, path: "/profile" },
];

const ACTIONS = [
  { icon: "👥", label: "Friends", path: "/friends", color: "#22d3ee", desc: "See who's going out" },
  { icon: "🛍️", label: "Store", path: "/store", color: "#a855f7", desc: "Spend your points" },
  {
    icon: "📅",
    label: "My Events",
    path: "/my-events",
    color: "#f59e0b",
    desc: "Shows you're attending",
  },
  {
    icon: "📍",
    label: "Add Venue",
    path: "/add-venue",
    color: "#22c55e",
    desc: "Submit a Toronto venue",
  },
  {
    icon: "🏆",
    label: "Trophies",
    path: "/achievements",
    color: "#fbbf24",
    desc: "Your badges and milestones",
  },
  { icon: "📅", label: "Calendar", path: "/calendar", color: "#ec4899", desc: "Browse by date" },
  {
    icon: "⚙️",
    label: "Settings",
    path: "/settings",
    color: "#64748b",
    desc: "Preferences and account",
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a1e" }}>
      <RightDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <main style={{ paddingBottom: 88 }}>{children}</main>

      <nav
        aria-label="Main"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg,transparent 0%,rgba(8,8,24,0.92) 30%,rgba(8,8,24,0.98) 100%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "10%",
            right: "10%",
            height: 1,
            background: "linear-gradient(90deg,transparent,rgba(34,211,238,0.3),transparent)",
          }}
        />

        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-around",
            padding: "0 2px 16px",
            maxWidth: 560,
            margin: "0 auto",
          }}
        >
          {NAV.map(({ label, icon: Icon, path, center }) => {
            const active = pathname === path || (path === "/" && pathname === "/map");

            if (center)
              return (
                <Link
                  key={path}
                  href={path}
                  aria-current={active ? "page" : undefined}
                  style={{
                    pointerEvents: "all",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    marginBottom: 12,
                    textDecoration: "none",
                  }}
                >
                  <div
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: "50%",
                      background: active
                        ? "linear-gradient(135deg,#22d3ee,#3b82f6)"
                        : "linear-gradient(135deg,#1e3a8a,#1e40af)",
                      border: `3px solid ${active ? "rgba(34,211,238,0.6)" : "rgba(255,255,255,0.15)"}`,
                      boxShadow: active
                        ? "0 0 0 6px rgba(34,211,238,0.15),0 8px 32px rgba(34,211,238,0.5)"
                        : "0 0 0 4px rgba(255,255,255,0.05),0 8px 24px rgba(0,0,0,0.5)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "all 0.3s cubic-bezier(0.22,1,0.36,1)",
                      transform: active ? "scale(1.08)" : "scale(1)",
                    }}
                  >
                    <Icon size={24} color="white" />
                  </div>
                  <span
                    style={{
                      fontSize: "9px",
                      fontWeight: 700,
                      color: active ? "#22d3ee" : "rgba(255,255,255,0.4)",
                      marginTop: 4,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                    }}
                  >
                    {label}
                  </span>
                </Link>
              );

            return (
              <Link
                key={path}
                href={path}
                aria-current={active ? "page" : undefined}
                style={{
                  pointerEvents: "all",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 3,
                  padding: "8px 8px",
                  borderRadius: "1rem",
                  textDecoration: "none",
                  transition: "all 0.2s",
                  marginBottom: 4,
                  position: "relative",
                }}
              >
                {active && (
                  <div
                    style={{
                      position: "absolute",
                      top: -2,
                      width: 4,
                      height: 4,
                      borderRadius: "50%",
                      background: "#22d3ee",
                      boxShadow: "0 0 6px rgba(34,211,238,0.8)",
                    }}
                  />
                )}
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "12px",
                    background: active ? "rgba(34,211,238,0.15)" : "transparent",
                    border: `1px solid ${active ? "rgba(34,211,238,0.4)" : "transparent"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.2s",
                    transform: active ? "translateY(-2px)" : "none",
                  }}
                >
                  <Icon size={18} color={active ? "#22d3ee" : "rgba(255,255,255,0.4)"} />
                </div>
                <span
                  style={{
                    fontSize: "9px",
                    fontWeight: 700,
                    color: active ? "#22d3ee" : "rgba(255,255,255,0.35)",
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                  }}
                >
                  {label}
                </span>
              </Link>
            );
          })}

          {/* More button: opens the drawer */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            style={{
              pointerEvents: "all",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              padding: "8px 8px",
              borderRadius: "1rem",
              background: "none",
              border: "none",
              cursor: "pointer",
              transition: "all 0.2s",
              marginBottom: 4,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: "12px",
                background: drawerOpen ? "rgba(168,85,247,0.15)" : "transparent",
                border: `1px solid ${drawerOpen ? "rgba(168,85,247,0.4)" : "transparent"}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.2s",
              }}
            >
              <MoreHorizontal size={18} color={drawerOpen ? "#d8b4fe" : "rgba(255,255,255,0.4)"} />
            </div>
            <span
              style={{
                fontSize: "9px",
                fontWeight: 700,
                color: drawerOpen ? "#d8b4fe" : "rgba(255,255,255,0.35)",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              More
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}

function RightDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useQuery(ME_QUERY);
  const profile = data?.me?.profile;

  // Close on Escape.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Stop the page behind from scrolling while it's open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 200,
          background: "rgba(5,5,20,0.7)",
          backdropFilter: "blur(4px)",
          opacity: open ? 1 : 0,
          pointerEvents: open ? "all" : "none",
          transition: "opacity 0.25s",
        }}
      />

      {/* Drawer */}
      <div
        role="dialog"
        aria-label="More"
        aria-hidden={!open}
        inert={!open}
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: 280,
          zIndex: 201,
          background: "rgba(8,8,24,0.98)",
          borderLeft: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "-8px 0 40px rgba(0,0,0,0.6)",
          transform: open ? "translateX(0)" : "translateX(100%)",
          transition: "transform 0.3s cubic-bezier(0.22,1,0.36,1)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
      >
        {/* Top glow */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: "linear-gradient(90deg,transparent,#22d3ee,transparent)",
          }}
        />

        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 16px 12px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <div>
            <p
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                color: "white",
                fontSize: "15px",
                margin: 0,
              }}
            >
              {profile?.playerName || "Explorer"}
            </p>
            <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
              Level {profile?.level ?? 1} · {profile?.points ?? 0} pts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={14} color="rgba(255,255,255,0.5)" />
          </button>
        </div>

        {/* Quick actions */}
        <div style={{ padding: "12px 12px 8px" }}>
          <p
            style={{
              color: "rgba(255,255,255,0.3)",
              fontSize: "10px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              margin: "0 0 10px",
              paddingLeft: 4,
            }}
          >
            QUICK ACCESS
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {ACTIONS.map((a) => (
              <Link
                key={a.label}
                href={a.path}
                onClick={onClose}
                style={{ textDecoration: "none" }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "11px 12px",
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: "1rem",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = `${a.color}12`)}
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "rgba(255,255,255,0.03)")
                  }
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "10px",
                      background: `${a.color}18`,
                      border: `1px solid ${a.color}30`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.1rem",
                      flexShrink: 0,
                    }}
                  >
                    {a.icon}
                  </div>
                  <div>
                    <p
                      style={{
                        color: "white",
                        fontWeight: 700,
                        fontSize: "13px",
                        margin: "0 0 1px",
                        fontFamily: "Poppins,sans-serif",
                      }}
                    >
                      {a.label}
                    </p>
                    <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
                      {a.desc}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Edit character */}
        <div style={{ padding: "8px 12px 16px" }}>
          <Link
            href="/edit-character"
            onClick={onClose}
            style={{
              width: "100%",
              padding: "13px",
              background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
              borderRadius: "1rem",
              color: "white",
              fontWeight: 800,
              fontSize: "13px",
              fontFamily: "Poppins,sans-serif",
              boxShadow: "0 4px 16px rgba(34,211,238,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              textDecoration: "none",
              boxSizing: "border-box",
            }}
          >
            ✏️ Edit Character
          </Link>
        </div>

        {/* Support the team */}
        <div style={{ padding: "0 12px 12px" }}>
          <div
            style={{
              background: "linear-gradient(135deg,rgba(34,211,238,0.1),rgba(168,85,247,0.1))",
              border: "1px solid rgba(34,211,238,0.2)",
              borderRadius: "1.25rem",
              padding: "14px",
              textAlign: "center",
            }}
          >
            <p
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 800,
                color: "white",
                fontSize: "14px",
                margin: "0 0 4px",
              }}
            >
              ❤️ Support BardFinder
            </p>
            <p
              style={{
                color: "rgba(255,255,255,0.4)",
                fontSize: "12px",
                margin: "0 0 12px",
                lineHeight: 1.5,
              }}
            >
              Help us keep the map free for everyone in Toronto&apos;s music scene
            </p>
            <Link
              href="/profile"
              onClick={onClose}
              style={{
                display: "block",
                width: "100%",
                padding: "11px",
                background: "linear-gradient(135deg,#22d3ee,#a855f7)",
                borderRadius: 999,
                color: "white",
                fontWeight: 800,
                fontSize: "13px",
                fontFamily: "Poppins,sans-serif",
                textDecoration: "none",
                boxSizing: "border-box",
              }}
            >
              💜 Support the Team
            </Link>
          </div>
        </div>

        {/* Bottom links */}
        <div
          style={{
            marginTop: "auto",
            padding: "12px 16px 32px",
            borderTop: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            {[
              ["Terms", "/terms"],
              ["Privacy", "/privacy"],
              ["Guidelines", "/guidelines"],
            ].map(([label, path]) => (
              <Link
                key={path}
                href={path!}
                onClick={onClose}
                style={{
                  color: "rgba(255,255,255,0.25)",
                  fontSize: "11px",
                  textDecoration: "none",
                  fontWeight: 600,
                }}
              >
                {label}
              </Link>
            ))}
          </div>
          <p
            style={{
              color: "rgba(255,255,255,0.15)",
              fontSize: "10px",
              textAlign: "center",
              margin: "8px 0 0",
            }}
          >
            BardFinder by MenguPixel · Toronto
          </p>
        </div>
      </div>
    </>
  );
}
