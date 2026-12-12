"use client";

import { getApolloContext, useQuery } from "@apollo/client/react";
import { Bell as BellIcon, X } from "lucide-react";
import Link from "next/link";
import { useContext, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FRIENDS_QUERY, INBOX_UNREAD_QUERY, ME_QUERY } from "@/client/operations";
import { storeEmote, storeItem } from "@/lib/store-catalog";

// Notifications, apart from the Inbox (the mail in the bottom bar): a bell that tells you something
// happened and takes you there. New gear → your Bag; a new level → My Bard; a friend request →
// Friends; a request waiting for your answer → the Inbox.
//
// Built from what the app already knows about you. What you've seen is remembered on this device.

type Note = { key: string; text: string; href: string; at: number };
type Saved = { items: string[]; level: number; notes: Note[]; seen: string[] };

const KEEP = 20;
const storeKey = (id: string) => `bf-notes:${id}`;

function load(id: string): Saved | null {
  try {
    const raw = localStorage.getItem(storeKey(id));
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function save(id: string, s: Saved) {
  try {
    localStorage.setItem(storeKey(id), JSON.stringify(s));
  } catch {
    // Private mode or full storage: notifications just won't be remembered.
  }
}

/**
 * Turn new gear and new levels into notes, against what this device saw last time. The first
 * time, everything you already have is just remembered, with no notes.
 */
function catchUp(id: string, owned: readonly string[], level: number): Saved {
  const was = load(id);
  if (!was) {
    const first = { items: [...owned], level, notes: [], seen: [] };
    save(id, first);
    return first;
  }
  const fresh = owned.filter((item) => !was.items.includes(item));
  if (fresh.length === 0 && level <= was.level) return was;
  const now = Date.now();
  const notes = [...was.notes];
  for (const item of fresh) {
    const name = storeItem(item)?.name ?? storeEmote(item)?.name ?? "Something new";
    notes.unshift({
      key: `gear:${item}`,
      text: `New gear: ${name}`,
      href: "/profile?tab=bag",
      at: now,
    });
  }
  if (level > was.level) {
    notes.unshift({
      key: `level:${level}`,
      text: `You reached level ${level}! +1 gem`,
      href: "/profile",
      at: now,
    });
  }
  const next = {
    ...was,
    items: [...owned],
    level: Math.max(level, was.level),
    notes: notes.slice(0, KEEP),
  };
  save(id, next);
  return next;
}

/** Nothing on pages outside the app (the legal pages), which have no API client. */
export function NotificationBell({ size = 48 }: { size?: number }) {
  const { client } = useContext(getApolloContext());
  return client ? <Bell size={size} /> : null;
}

function Bell({ size }: { size: number }) {
  const { data: me } = useQuery(ME_QUERY, { fetchPolicy: "cache-first" });
  const { data: friends } = useQuery(FRIENDS_QUERY, { fetchPolicy: "cache-and-network" });
  const { data: inbox } = useQuery(INBOX_UNREAD_QUERY, { fetchPolicy: "cache-first" });
  const [open, setOpen] = useState(false);
  const [seenTick, setSeenTick] = useState(0);

  const id = me?.me?.profile?.id;
  const level = me?.me?.profile?.level ?? 0;
  const owned = useMemo(() => me?.me?.ownedItemIds ?? [], [me]);
  // What this device has noted for you, with any new gear or level added.
  const saved = useMemo(
    () => (id && typeof window !== "undefined" ? catchUp(id, owned, level) : null),
    // seenTick: read again after the panel marks everything seen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, owned, level, seenTick],
  );

  // Live notes: things waiting on you right now.
  const unread = inbox?.inboxUnread ?? 0;
  const live: Note[] = [
    ...(friends?.friendRequests ?? []).map((r) => ({
      key: `friend:${r.id}`,
      text: `${r.from.playerName} wants to be friends`,
      href: "/friends",
      at: Date.parse(String(r.createdAt)) || 0,
    })),
    ...(unread > 0
      ? [
          {
            key: `inbox:${unread}`,
            text:
              unread === 1
                ? "1 request is waiting in your Inbox"
                : `${unread} requests are waiting in your Inbox`,
            href: "/inbox",
            at: 0,
          },
        ]
      : []),
  ];
  const all = [...live, ...(saved?.notes ?? [])];
  const seen = new Set(saved?.seen ?? []);
  const fresh = all.filter((n) => !seen.has(n.key)).length;

  const show = () => {
    setOpen(true);
    if (id && saved) {
      const next = { ...saved, seen: all.map((n) => n.key) };
      save(id, next);
      setSeenTick((t) => t + 1);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={fresh > 0 ? `Notifications, ${fresh} new` : "Notifications"}
        title="Notifications"
        className="h-stk"
        style={{
          position: "relative",
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          cursor: "pointer",
          color: "#241c2b",
          background: fresh > 0 ? "#f2d184" : "#fbf4e3",
        }}
      >
        <BellIcon size={size * 0.48} strokeWidth={2.3} aria-hidden />
        {fresh > 0 && (
          <span className="h-badge" aria-hidden style={{ top: -4, right: -4 }}>
            {fresh > 99 ? "99+" : fresh}
          </span>
        )}
      </button>
      {open &&
        // On top of everything: the map buttons sit in their own layers.
        createPortal(
          <div
            onClick={() => setOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 200,
              background: "rgba(36,28,43,0.35)",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              paddingTop: 76,
            }}
          >
            <div
              role="dialog"
              aria-label="Notifications"
              onClick={(e) => e.stopPropagation()}
              className="h-stk"
              style={{
                width: "min(360px, 92vw)",
                maxHeight: "70vh",
                overflowY: "auto",
                background: "#fbf4e3",
                padding: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
                <h2 style={{ margin: 0, flex: 1, fontSize: 20, fontWeight: 800 }}>Notifications</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  style={{ border: 0, background: "none", cursor: "pointer", color: "#241c2b" }}
                >
                  <X size={22} aria-hidden />
                </button>
              </div>
              {all.length === 0 ? (
                <p style={{ margin: "8px 0", fontSize: 15 }}>
                  Nothing new yet. Check in at a show to earn gear and levels.
                </p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                  {all.map((n) => (
                    <li key={n.key}>
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        style={{
                          display: "block",
                          padding: "12px 14px",
                          borderRadius: 12,
                          border: "2.5px solid #241c2b",
                          background:
                            n.href === "/inbox" || n.href === "/friends" ? "#f5cdd9" : "#dacff0",
                          color: "#241c2b",
                          fontSize: 16,
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        {n.text}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
