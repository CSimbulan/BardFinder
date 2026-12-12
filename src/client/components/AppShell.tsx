"use client";

import { useQuery } from "@apollo/client/react";
import {
  Menu,
  Map as MapIcon,
  Ticket,
  Building2,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Guitar,
  Inbox,
  Mail,
  MapPinPlus,
  Heart,
  Mic,
  Pencil,
  ScanLine,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Trophy,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { INBOX_UNREAD_QUERY, MANAGED_VENUES_QUERY, ME_QUERY } from "@/client/operations";
import { NoticePopup } from "@/client/inbox/NoticePopup";
import { INBOX_POLL_MS } from "@/lib/inbox";

// The signed-in app's frame in the H style: a cream bottom nav with ink line icons, the round Map
// button raised in the middle, and the More drawer.

// The bar: the map, tonight's shows, the store, the raised SCAN (check in) in the middle, then
// your mail (the Inbox), friends and your bard. Everything else is in the More menu.
const NAV: { label: string; icon: LucideIcon; path: string; center?: boolean }[] = [
  { label: "Home", icon: MapIcon, path: "/" },
  { label: "Shows", icon: Ticket, path: "/discover" },
  { label: "Store", icon: ShoppingBag, path: "/store" },
  { label: "Scan", icon: ScanLine, path: "/?scan=1", center: true },
  { label: "Inbox", icon: Mail, path: "/inbox" },
  { label: "Friends", icon: Users, path: "/friends" },
  { label: "My Bard", icon: User, path: "/profile" },
];

type Action = { icon: LucideIcon; label: string; path: string; color: string; desc: string };

// Each action's icon sits on one of the H pastels.
const ACTIONS: Action[] = [
  {
    icon: Users,
    label: "Friends",
    path: "/friends",
    color: "#9cc6e6",
    desc: "See who's going out",
  },
  {
    icon: Heart,
    label: "Following",
    path: "/following",
    color: "#d9cff2",
    desc: "Bands you follow",
  },
  {
    icon: ShoppingBag,
    label: "Store",
    path: "/store",
    color: "#b9a6e3",
    desc: "Spend your points",
  },
  {
    icon: Guitar,
    label: "Artist Profile",
    path: "/profile/artist",
    color: "#b9a6e3",
    desc: "Your band page and lineups",
  },
  {
    icon: CalendarDays,
    label: "My Shows",
    path: "/discover?view=mine",
    color: "#efb187",
    desc: "Going, hosting and past",
  },
  {
    icon: Mic,
    label: "Host a Show",
    path: "/create-event",
    color: "#eea6bd",
    desc: "Put your own gig on the map",
  },
  {
    icon: MapPinPlus,
    label: "Add Venue",
    path: "/add-venue",
    color: "#a6d9b9",
    desc: "Submit a Toronto venue",
  },
  {
    icon: Trophy,
    label: "Trophies",
    path: "/achievements",
    color: "#f2d184",
    desc: "Your badges and milestones",
  },
  {
    icon: Calendar,
    label: "Calendar",
    path: "/calendar",
    color: "#eea6bd",
    desc: "Browse by date",
  },
  {
    icon: Settings,
    label: "Settings",
    path: "/settings",
    color: "#fbf4e3",
    desc: "Preferences and account",
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // The Inbox badge: unread notices plus requests waiting for an answer.
  // Checks often while the app is on screen (not in a background tab), and right away when the
  // player comes back to it, so a new notice pops up soon after it's sent.
  const { data: inbox, refetch: refetchInbox } = useQuery(INBOX_UNREAD_QUERY, {
    pollInterval: INBOX_POLL_MS,
    skipPollAttempt: () => document.visibilityState === "hidden",
    fetchPolicy: "cache-and-network",
  });
  const unread = inbox?.inboxUnread ?? 0;
  // The More drawer opens from the top-left menu button: AppShell's own, or the map's ("bf-more").
  useEffect(() => {
    const open = () => setDrawerOpen(true);
    window.addEventListener("bf-more", open);
    return () => window.removeEventListener("bf-more", open);
  }, []);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void refetchInbox().catch(() => {});
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [refetchInbox]);

  return (
    <div style={{ minHeight: "100vh", background: "#f2e8d3" }}>
      <NoticePopup notice={inbox?.latestNotice} />
      <RightDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} unread={unread} />
      {pathname !== "/" && pathname !== "/map" && (
        <button
          type="button"
          aria-label="More"
          className="h-stk"
          onClick={() => setDrawerOpen(true)}
          style={{
            position: "fixed",
            top: 20,
            left: 14,
            zIndex: 60,
            width: 52,
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#241c2b",
            padding: 0,
          }}
        >
          <Menu size={24} strokeWidth={2.4} aria-hidden />
        </button>
      )}

      <main style={{ paddingBottom: 96 }}>{children}</main>

      <nav aria-label="Main" className="h-nav">
        <div className="h-nav__inner">
          {NAV.map(({ label, icon: Icon, path, center }) => {
            const active = !center && (pathname === path || (path === "/" && pathname === "/map"));
            if (center)
              return (
                <Link
                  key={path}
                  href={path}
                  aria-current={active ? "page" : undefined}
                  className="h-center"
                  onClick={(e) => {
                    // Already on the map: open the scanner there instead of reloading it.
                    if (pathname === "/" || pathname === "/map") {
                      e.preventDefault();
                      window.dispatchEvent(new Event("bf-scan"));
                    }
                  }}
                >
                  <Icon size={26} strokeWidth={2.4} aria-hidden />
                  {label}
                </Link>
              );
            return (
              <Link
                key={path}
                href={path}
                aria-current={active ? "page" : undefined}
                aria-label={path === "/inbox" && unread > 0 ? `Inbox, ${unread} new` : undefined}
                className="h-tab"
              >
                <span className="h-tab__ic">
                  <Icon size={22} strokeWidth={2.2} aria-hidden />
                  {path === "/inbox" && unread > 0 && (
                    <span className="h-badge" aria-hidden>
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function RightDrawer({
  open,
  onClose,
  unread,
}: {
  open: boolean;
  onClose: () => void;
  unread: number;
}) {
  const { data } = useQuery(ME_QUERY);
  const profile = data?.me?.profile;
  const { data: managed } = useQuery(MANAGED_VENUES_QUERY, { skip: !open });
  const myVenues = managed?.managedVenues ?? [];
  const [venuesOpen, setVenuesOpen] = useState(false);
  // The Inbox first, then the usual links, then the admin page for admins. Venues the player runs
  // are folded into one My Venues group below.
  const actions: Action[] = [
    {
      icon: Inbox,
      label: unread > 0 ? `Inbox (${unread})` : "Inbox",
      path: "/inbox",
      color: "#eea6bd",
      desc: unread > 0 ? "Requests and updates waiting" : "Requests and updates",
    },
    ...ACTIONS,
    ...(data?.me?.isAdmin
      ? [
          {
            icon: ShieldCheck,
            label: "Admin",
            path: "/admin",
            color: "#b9a6e3",
            desc: "Review and moderate",
          },
        ]
      : []),
  ];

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
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 200,
          background: "rgba(36,28,43,0.45)",
          opacity: open ? 1 : 0,
          pointerEvents: open ? "all" : "none",
          transition: "opacity 0.25s",
        }}
      />

      <div
        role="dialog"
        aria-label="More"
        aria-hidden={!open}
        inert={!open}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: 290,
          zIndex: 201,
          background: "#f2e8d3",
          borderRight: "3px solid #241c2b",
          transform: open ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.3s cubic-bezier(0.22,1,0.36,1)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "16px 14px 14px",
            background: "#fbf4e3",
            borderBottom: "2.5px solid #241c2b",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <p
              className="h-disp"
              style={{
                fontSize: 17,
                margin: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {profile?.playerName || "Explorer"}
            </p>
            <p className="h-lbl" style={{ margin: "2px 0 0", letterSpacing: "0.08em" }}>
              LV {profile?.level ?? 1} · {profile?.points ?? 0} PTS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-stk"
            style={{
              width: 40,
              height: 40,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              padding: 0,
            }}
          >
            <X size={18} strokeWidth={2.4} aria-hidden />
          </button>
        </div>

        <div style={{ padding: "14px 12px 8px" }}>
          <p className="h-lbl" style={{ margin: "0 0 10px 4px" }}>
            Quick access
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {actions.map((a) => (
              <DrawerRow key={a.path} href={a.path} onClick={onClose} action={a} />
            ))}
          </div>
          {myVenues.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setVenuesOpen((v) => !v)}
                aria-expanded={venuesOpen}
                className="h-stk"
                style={{
                  ...ROW,
                  width: "100%",
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: "inherit",
                }}
              >
                <span style={{ ...ICON_BOX, background: "#a6d9b9" }}>
                  <Building2 size={19} strokeWidth={2.2} aria-hidden />
                </span>
                <span style={{ flex: 1 }}>
                  <span style={ROW_TITLE}>My Venues ({myVenues.length})</span>
                  <span style={ROW_DESC}>Dashboards for the venues you run</span>
                </span>
                {venuesOpen ? (
                  <ChevronUp size={18} aria-hidden />
                ) : (
                  <ChevronDown size={18} aria-hidden />
                )}
              </button>
              {venuesOpen && (
                <ul
                  style={{
                    listStyle: "none",
                    margin: "8px 0 0",
                    padding: "0 0 0 14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  {myVenues.map((v) => (
                    <li key={v.id}>
                      <Link
                        href={`/venue/${v.id}/dashboard`}
                        onClick={onClose}
                        className="h-stk"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "9px 12px",
                          fontSize: 13,
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        <SlidersHorizontal size={16} aria-hidden /> {v.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div style={{ padding: "8px 12px 16px" }}>
          <Link
            href="/profile?tab=bag"
            onClick={onClose}
            className="h-btn"
            style={{ width: "100%" }}
          >
            <Pencil size={17} strokeWidth={2.4} aria-hidden /> Edit Character
          </Link>
        </div>

        {/* The old "Support BardFinder" card linked to the paid supporter card on the profile; both
            come back when paying works. */}

        <div
          style={{
            marginTop: "auto",
            padding: "12px 16px 32px",
            borderTop: "2.5px solid #241c2b",
            background: "#fbf4e3",
          }}
        >
          <div style={{ display: "flex", gap: 14, justifyContent: "center" }}>
            {[
              ["Terms", "/terms"],
              ["Privacy", "/privacy"],
              ["Guidelines", "/guidelines"],
            ].map(([label, path]) => (
              <Link
                key={path}
                href={path!}
                onClick={onClose}
                style={{ color: "#241c2b", fontSize: 11, fontWeight: 700 }}
              >
                {label}
              </Link>
            ))}
          </div>
          <p className="h-lbl" style={{ textAlign: "center", margin: "8px 0 0", fontSize: 10 }}>
            BardFinder · Toronto
          </p>
        </div>
      </div>
    </>
  );
}

const ROW = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "9px 10px",
  textDecoration: "none",
} as const;
const ICON_BOX = {
  width: 38,
  height: 38,
  borderRadius: 10,
  border: "2px solid #241c2b",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  color: "#241c2b",
} as const;
const ROW_TITLE = { display: "block", color: "#241c2b", fontWeight: 700, fontSize: 13 } as const;
const ROW_DESC = { display: "block", color: "#5d5163", fontSize: 11 } as const;

function DrawerRow({
  href,
  onClick,
  action,
}: {
  href: string;
  onClick: () => void;
  action: Action;
}) {
  const Icon = action.icon;
  return (
    <Link href={href} onClick={onClick} className="h-stk" style={ROW}>
      <span style={{ ...ICON_BOX, background: action.color }}>
        <Icon size={19} strokeWidth={2.2} aria-hidden />
      </span>
      <span>
        <span style={ROW_TITLE}>{action.label}</span>
        <span style={ROW_DESC}>{action.desc}</span>
      </span>
    </Link>
  );
}
