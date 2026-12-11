"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { shouldPopUp } from "@/lib/inbox";

type Notice = { id: string; title: string; body: string; link?: string | null; createdAt: unknown };

/** Shared by every tab, so a notice pops up once, not once per tab or reload. */
const LAST_SHOWN_KEY = "bf-last-notice";
const SHOW_FOR_MS = 12_000;

function lastShown(): string | null {
  try {
    return localStorage.getItem(LAST_SHOWN_KEY);
  } catch {
    return null;
  }
}

function rememberShown(id: string) {
  try {
    localStorage.setItem(LAST_SHOWN_KEY, id);
  } catch {
    // Private mode without storage: it may pop up again after a reload, which is harmless.
  }
}

/**
 * A card that slides in at the top when a new notice reaches the player's Inbox while the app is
 * open (a show they're going to is cancelled, a band asks to join, and so on). View opens what
 * it's about; it goes away by itself after a few seconds.
 */
export function NoticePopup({ notice }: { notice: Notice | null | undefined }) {
  const pathname = usePathname();
  const [shown, setShown] = useState<Notice | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!notice) return;
    const createdAt = String(notice.createdAt);
    if (!shouldPopUp({ id: notice.id, createdAt }, lastShown(), pathname)) return;
    rememberShown(notice.id);
    // Shown from a timer, like its hiding, rather than straight from the effect.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setShown(notice);
      timer.current = setTimeout(() => setShown(null), SHOW_FOR_MS);
    }, 0);
  }, [notice, pathname]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div role="status" aria-live="polite">
      {shown && (
        <div className="notice-popup">
          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="notice-popup__title">{shown.title}</p>
            <p className="notice-popup__body">{shown.body}</p>
          </div>
          <Link
            href={shown.link ?? "/inbox"}
            onClick={() => setShown(null)}
            className="bf-button notice-popup__view"
          >
            View
          </Link>
          <button
            type="button"
            onClick={() => setShown(null)}
            aria-label="Dismiss"
            title="Dismiss"
            className="notice-popup__close"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
