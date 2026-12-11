"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// The old app's OfflineDetector: a pill at the top while the connection is down, then "Back
// online!" for a few seconds. The colours are darker than the old ones so the white text stays
// readable (at least 4.5:1).

const BACK_ONLINE_MS = 3000;

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflineBanner() {
  // The server can't know, so it assumes online (and renders nothing).
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const [wasOffline, setWasOffline] = useState(false);
  const [backOnline, setBackOnline] = useState(false);

  // Adjusting state while rendering (React's pattern for "state from a changed value").
  if (!online && !wasOffline) {
    setWasOffline(true);
    setBackOnline(false);
  }
  if (online && wasOffline) {
    setWasOffline(false);
    setBackOnline(true);
  }

  useEffect(() => {
    if (!backOnline) return;
    const hide = setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
    return () => clearTimeout(hide);
  }, [backOnline]);

  const show = !online || backOnline;
  return (
    <div role="status" aria-live="polite">
      {show && (
        <div
          className="bf-offline-banner"
          style={{
            position: "fixed",
            top: 20,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            background: online
              ? "linear-gradient(135deg,#a6d9b9,#a6d9b9)"
              : "linear-gradient(135deg,#f2b2a6,#f2b2a6)",
            color: "#241c2b",
            borderRadius: 999,
            padding: "10px 20px",
            fontWeight: 700,
            fontSize: "13px",
            boxShadow: "0 8px 24px rgba(251,244,227,0.4)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontFamily: "'Space Mono', monospace",
          }}
        >
          <span aria-hidden style={{ fontSize: "16px" }}>
            {online ? "✅" : "📵"}
          </span>
          {online ? "Back online!" : "You're offline. Some features won't work."}
        </div>
      )}
    </div>
  );
}
