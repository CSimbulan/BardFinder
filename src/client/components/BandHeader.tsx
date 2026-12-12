"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

// The big coloured band at the top of the main pages (Shows, Store, Bag, Stat Sheet, Friends,
// Following, My Bard): the title in the display font, a line under it, Back beside the menu
// button, and a sticker on the right. One layout, so the menu button (fixed, top-left, from
// AppShell) never covers the title or Back, and every page's title looks the same.

const STICKER: CSSProperties = {
  width: 52,
  height: 52,
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#241c2b",
  cursor: "pointer",
  padding: 0,
  textDecoration: "none",
};

export type Back = { label?: string } & ({ href: string } | { onClick: () => void });

export function BandHeader({
  title,
  subtitle,
  background,
  back,
  right,
  bleed = false,
}: {
  title: string;
  subtitle?: ReactNode;
  background: string;
  back?: Back;
  right?: ReactNode;
  /** Inside a padded, centred column: stretch to the screen's edges anyway. */
  bleed?: boolean;
}) {
  const backLabel = back?.label ?? "Back";
  return (
    <header
      style={{
        height: 96,
        padding: "0 14px",
        display: "flex",
        alignItems: "center",
        gap: 8,
        background,
        borderBottom: "2.5px solid #241c2b",
        ...(bleed ? { margin: "0 calc(50% - 50vw) 18px" } : {}),
      }}
    >
      {/* The menu button sits here. */}
      <span aria-hidden style={{ width: 52, flexShrink: 0 }} />
      {back &&
        ("href" in back ? (
          <Link href={back.href} aria-label={backLabel} className="h-stk" style={STICKER}>
            <ArrowLeft size={24} strokeWidth={2.4} aria-hidden />
          </Link>
        ) : (
          <button
            type="button"
            aria-label={backLabel}
            onClick={back.onClick}
            className="h-stk"
            style={STICKER}
          >
            <ArrowLeft size={24} strokeWidth={2.4} aria-hidden />
          </button>
        ))}
      <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
        <h1
          className="h-disp"
          style={{
            margin: 0,
            fontSize: "clamp(22px, 6.5vw, 28px)",
            lineHeight: 1.05,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <div
            style={{
              marginTop: 6,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
      <div style={{ minWidth: 52, display: "flex", justifyContent: "flex-end", flexShrink: 0 }}>
        {right}
      </div>
    </header>
  );
}

/** A square sticker for the header's right side (Trophy Room, Add a friend). */
export const headerSticker = STICKER;
