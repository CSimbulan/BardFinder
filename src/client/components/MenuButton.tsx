"use client";

import { Menu } from "lucide-react";
import type { CSSProperties } from "react";

/** The ☰ More button. The page headers carry it in their top-left corner, so it scrolls (or sticks)
 *  with the header instead of floating over the page; AppShell opens the drawer on "bf-more". */
export function MenuButton({
  fallback = false,
  style,
}: {
  /** AppShell's copy for screens without a header; hidden (globals.css) when a header has one. */
  fallback?: boolean;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      aria-label="More"
      className={fallback ? "h-stk bf-menu bf-menu--fallback" : "h-stk bf-menu"}
      onClick={() => window.dispatchEvent(new Event("bf-more"))}
      style={{
        width: 52,
        height: 52,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        color: "#241c2b",
        padding: 0,
        ...style,
      }}
    >
      <Menu size={24} strokeWidth={2.4} aria-hidden />
    </button>
  );
}
