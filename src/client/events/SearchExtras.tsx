"use client";

import { useApolloClient } from "@apollo/client/react";
import { Camera } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LINK_PATH_QUERY } from "@/client/operations";
import { QRScanner } from "@/client/points/QRScanner";
import { cleanHandle } from "@/lib/handles";
import { looksLikeLink, readScan } from "@/lib/scan";

// The Shows search box's helpers: the 📷 button (scan a poster's or a band's QR code), "Go to
// bard.website/k7q3" when what's typed is a show code or a link name, recent searches, and the
// one-time tip bubble.

type Say = (text: string, tone: "green" | "red" | "blue") => void;

const LOOKUP_DELAY_MS = 350;
const SAVE_DELAY_MS = 1500;
const RECENT_KEY = "bardfinder:recent-searches";
const RECENT_MAX = 5;
const TIP_KEY = "bardfinder:search-tip-seen";

/** Where a show code or link name goes, looked up as it's typed. */
function useLinkPath(text: string) {
  const client = useApolloClient();
  const [found, setFound] = useState<{ text: string; path: string } | null>(null);
  const t = text.trim();
  const worth = t.length >= 3 && looksLikeLink(t);
  useEffect(() => {
    if (!worth) return;
    let live = true;
    const timer = window.setTimeout(() => {
      void client
        .query({ query: LINK_PATH_QUERY, variables: { text: t } })
        .then(({ data }) => {
          if (live) setFound(data?.linkPath ? { text: t, path: data.linkPath } : null);
        })
        .catch(() => {});
    }, LOOKUP_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [client, t, worth]);
  return worth && found?.text === t ? found.path : null;
}

/** "Go to bard.website/k7q3 →", when what's typed is a show code or someone's link. */
export function LinkJump({ typed }: { typed: string }) {
  const path = useLinkPath(typed);
  if (!path) return null;
  const host = window.location.host;
  return (
    <Link
      href={path}
      className="h-stk"
      style={{
        display: "block",
        padding: "12px 14px",
        marginBottom: 12,
        background: "#bfe0f5",
        color: "#241c2b",
        fontWeight: 700,
        fontSize: "14px",
        textDecoration: "none",
      }}
    >
      🔗 Go to {host}/{cleanHandle(typed)} →
    </Link>
  );
}

/** The 📷 button in the search box: scan a QR code from a poster, a merch table or a kick drum. */
export function ScanButton({ onMessage }: { onMessage: Say }) {
  const client = useApolloClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const scanned = async (text: string) => {
    setOpen(false);
    const read = readScan(text, window.location.host);
    switch (read.kind) {
      case "path":
        router.push(read.path);
        return;
      case "link": {
        const { data } = await client
          .query({ query: LINK_PATH_QUERY, variables: { text: read.text } })
          .catch(() => ({ data: null }));
        if (data?.linkPath) router.push(data.linkPath);
        else onMessage("That code isn't on BardFinder", "red");
        return;
      }
      case "ticket":
        onMessage("That's a ticket: the host scans it at the door.", "blue");
        return;
      case "checkIn":
        onMessage("That's a venue's check-in code: tap Scan at the bottom to check in.", "blue");
        return;
      default:
        onMessage("That QR code isn't a BardFinder link", "red");
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label="Scan a QR code"
        title="Scan a QR code"
        onClick={() => setOpen(true)}
        style={{
          background: "none",
          border: 0,
          padding: 4,
          cursor: "pointer",
          color: "#241c2b",
          display: "flex",
        }}
      >
        <Camera size={19} strokeWidth={2.4} aria-hidden />
      </button>
      {open && (
        <QRScanner
          onScan={(text) => void scanned(text)}
          onClose={() => setOpen(false)}
          busy={false}
          error={null}
          onRetry={() => {}}
        />
      )}
    </>
  );
}

function loadRecent(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Recent searches under the box while it's empty (tap one to search it again). What's typed is
 * kept once they stop typing for a moment.
 */
export function RecentSearches({ typed, onPick }: { typed: string; onPick: (q: string) => void }) {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    const timer = window.setTimeout(() => setRecent(loadRecent()));
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const t = typed.trim();
    if (t.length < 3) return;
    const timer = window.setTimeout(() => {
      const next = [t, ...loadRecent().filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(
        0,
        RECENT_MAX,
      );
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // No storage: nothing to remember.
      }
      setRecent(next);
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [typed]);

  if (typed || recent.length === 0) return null;
  const clear = () => {
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // Nothing to clear.
    }
    setRecent([]);
  };
  return (
    <div
      style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}
    >
      <span style={{ fontSize: "11px", color: "#5d5163", fontWeight: 700 }}>RECENT</span>
      {recent.map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onPick(r)}
          style={{
            background: "#fbf4e3",
            border: "1.5px solid #241c2b",
            borderRadius: 999,
            padding: "3px 10px",
            fontSize: "12px",
            color: "#241c2b",
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          {r}
        </button>
      ))}
      <button
        type="button"
        onClick={clear}
        style={{
          background: "none",
          border: 0,
          fontSize: "11px",
          color: "#5d5163",
          textDecoration: "underline",
          cursor: "pointer",
        }}
      >
        Clear
      </button>
    </div>
  );
}

/** A one-time tip under the search box, until they close it or search. */
export function SearchTip({ searched }: { searched: boolean }) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setSeen(localStorage.getItem(TIP_KEY) === "1");
      } catch {
        setSeen(true);
      }
    });
    return () => window.clearTimeout(timer);
  }, []);
  const close = () => {
    setSeen(true);
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
      // Shown again next time: harmless.
    }
  };
  useEffect(() => {
    if (searched && !seen) {
      const timer = window.setTimeout(close);
      return () => window.clearTimeout(timer);
    }
  }, [searched, seen]);
  if (seen) return null;
  return (
    <div
      role="note"
      style={{
        position: "relative",
        background: "#241c2b",
        color: "#fbf4e3",
        borderRadius: "0.9rem",
        padding: "10px 36px 10px 12px",
        fontSize: "12.5px",
        lineHeight: 1.45,
        marginBottom: 12,
      }}
    >
      <span
        aria-hidden
        style={{
          position: "absolute",
          top: -7,
          left: 28,
          width: 14,
          height: 14,
          background: "#241c2b",
          transform: "rotate(45deg)",
        }}
      />
      <strong>Tip:</strong> search a band, a venue or a street. Got a link like{" "}
      <code style={{ color: "#f2d184" }}>k7q3</code> from a post? Type it here, or tap 📷 to scan a
      poster.
      <button
        type="button"
        aria-label="Close tip"
        onClick={close}
        style={{
          position: "absolute",
          top: 6,
          right: 8,
          background: "none",
          border: 0,
          color: "#fbf4e3",
          fontSize: "16px",
          cursor: "pointer",
        }}
      >
        ✕
      </button>
    </div>
  );
}
