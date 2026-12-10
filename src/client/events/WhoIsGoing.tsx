"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { FriendAvatar } from "@/client/friends/shared";
import { crowdLabel, friendsGoingText, friendsSummary } from "@/lib/going";
import type { ShowEvent } from "./shared";

// Who's going to a show, on its card: a friends chip (mini avatars and short names; tap for the
// full list) and, apart from it, a general crowd count ("5+ going", "100+ going").

type GoingEvent = Pick<ShowEvent, "artistName" | "goingCount" | "isGoing" | "friendsGoing">;
type FriendGoing = ShowEvent["friendsGoing"][number];

const MAX_FACES = 3;

const chip = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  height: 22,
  padding: "0 8px",
  borderRadius: 999,
  fontSize: "10px",
  fontWeight: 700,
  whiteSpace: "nowrap",
  flexShrink: 0,
} as const;

/** Up to three overlapping mini avatars. */
function Faces({ friends }: { friends: FriendGoing[] }) {
  return (
    <span aria-hidden style={{ display: "inline-flex", flexShrink: 0 }}>
      {friends.slice(0, MAX_FACES).map((f, i) => (
        <span
          key={f.id}
          style={{
            marginLeft: i ? -6 : 0,
            borderRadius: "50%",
            boxShadow: "0 0 0 1.5px #0a0a1e",
            display: "inline-flex",
            position: "relative",
            zIndex: MAX_FACES - i,
          }}
        >
          <FriendAvatar player={f} size={16} />
        </span>
      ))}
    </span>
  );
}

/**
 * The friends chip and the crowd chip, side by side. The friends chip opens the full list of
 * friends going unless `interactive` is false (say, inside a link that already goes to the show).
 */
export function GoingChips({
  event,
  interactive = true,
  style,
}: {
  event: GoingEvent;
  interactive?: boolean;
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const friends = event.friendsGoing;
  const crowd = crowdLabel(event.goingCount, event.isGoing);
  if (!friends.length && !crowd) return null;

  const friendsChipStyle = {
    ...chip,
    maxWidth: 150,
    paddingLeft: 4,
    background: "rgba(34,211,238,0.12)",
    border: "1px solid rgba(34,211,238,0.35)",
    color: "#67e8f9",
    cursor: interactive ? "pointer" : "inherit",
    fontFamily: "inherit",
    fontSize: "10px",
    fontWeight: 700,
  } as const;
  const friendsChipContent = (
    <>
      <Faces friends={friends} />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
        {friendsSummary(friends.map((f) => f.playerName))}
      </span>
    </>
  );

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        minWidth: 0,
        flexWrap: "wrap",
        ...style,
      }}
    >
      {friends.length > 0 &&
        (interactive ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-label={`${friendsGoingText(friends.length)}. See who.`}
            style={friendsChipStyle}
          >
            {friendsChipContent}
          </button>
        ) : (
          <span aria-label={friendsGoingText(friends.length)} style={friendsChipStyle}>
            {friendsChipContent}
          </span>
        ))}
      {crowd && (
        <span
          aria-label={crowd.full}
          style={{
            ...chip,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "rgba(255,255,255,0.55)",
          }}
        >
          <span aria-hidden>🔥</span>
          <span aria-hidden>{crowd.short}</span>
        </span>
      )}
      {open && <FriendsGoingSheet event={event} onClose={() => setOpen(false)} />}
    </span>
  );
}

/** A bottom sheet listing every friend going, each linking to their profile. */
function FriendsGoingSheet({ event, onClose }: { event: GoingEvent; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  // The latest onClose, so the effect below runs once per opening, not on every render.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  // Escape closes it. Listen while the event is on its way down, before the page's own key
  // handlers can stop it, and put focus in the sheet, handing it back to the chip on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      opener?.focus();
    };
  }, []);

  const friends = event.friendsGoing;
  const crowd = crowdLabel(event.goingCount, event.isGoing);
  const title = friendsGoingText(friends.length);

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 480,
          maxHeight: "70vh",
          display: "flex",
          flexDirection: "column",
          background: "#0d0d24",
          border: "1px solid rgba(34,211,238,0.2)",
          borderBottom: "none",
          borderRadius: "1.25rem 1.25rem 0 0",
          padding: "10px 16px calc(16px + env(safe-area-inset-bottom))",
        }}
      >
        <div
          aria-hidden
          style={{
            width: 36,
            height: 4,
            borderRadius: 2,
            background: "rgba(255,255,255,0.2)",
            margin: "0 auto 12px",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <h2
            style={{
              flex: 1,
              margin: 0,
              fontFamily: "Poppins,sans-serif",
              fontSize: "1rem",
              fontWeight: 800,
              color: "white",
            }}
          >
            👥 {title}
          </h2>
          <button
            type="button"
            ref={closeButton}
            onClick={onClose}
            aria-label="Close"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 999,
              width: 28,
              height: 28,
              color: "rgba(255,255,255,0.6)",
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
        <p
          style={{
            margin: "0 0 12px",
            fontSize: "12px",
            color: "rgba(255,255,255,0.4)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {event.artistName}
          {crowd && ` · 🔥 ${crowd.short}`}
        </p>
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          {friends.map((f) => (
            <li key={f.id}>
              <Link
                href={`/friends/${f.id}`}
                onClick={onClose}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: "0.9rem",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  textDecoration: "none",
                }}
              >
                <FriendAvatar player={f} size={34} />
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    color: "white",
                    fontWeight: 700,
                    fontSize: "14px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {f.playerName}
                </span>
                <span style={{ color: "#fbbf24", fontSize: "11px", fontWeight: 700 }}>
                  Lv {f.level}
                </span>
                <span aria-hidden style={{ color: "rgba(255,255,255,0.3)" }}>
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
