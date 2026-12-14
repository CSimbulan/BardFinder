"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { MenuButton } from "@/client/components/MenuButton";
import { InboxBell } from "@/client/inbox/InboxBell";
import type { ReactNode } from "react";

/** The H page header: a sky band with the title centred, a Back sticker on the left and the Inbox
 *  (or `right`) on the right. Sticky, so Back stays in reach. */
export function PageHeader({
  title,
  subtitle,
  right,
  onBack,
  noBack = false,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  /** What Back does, when it shouldn't leave the page (a form's earlier step). */
  onBack?: () => void;
  /** For the nav's own screens, which have nowhere to go back to. */
  noBack?: boolean;
}) {
  const router = useRouter();
  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        // Full width even inside a page's padded, centred column.
        marginLeft: "calc(50% - 50vw)",
        marginRight: "calc(50% - 50vw)",
        minHeight: 84,
        // Padding and gaps tighten on the narrowest phones to leave the title room.
        padding: "14px clamp(8px, 3vw, 14px) 12px",
        display: "flex",
        alignItems: "center",
        gap: "clamp(5px, 2vw, 10px)",
        background: "#a9c8e2",
        borderBottom: "2.5px solid #241c2b",
      }}
    >
      {/* The menu button, then Back beside it. */}
      <MenuButton />
      <div style={{ width: 48, flexShrink: 0 }}>
        {!noBack && (
          <button
            type="button"
            aria-label="Back"
            onClick={() =>
              onBack ? onBack() : window.history.length > 1 ? router.back() : router.push("/")
            }
            className="h-stk"
            style={{
              width: 48,
              height: 48,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              padding: 0,
            }}
          >
            <ChevronLeft size={24} strokeWidth={2.6} aria-hidden />
          </button>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
        {/* Shrinks on phones so a title like "Create Event" stays on one line between the buttons. */}
        <h1
          className="h-disp"
          style={{ fontSize: "clamp(17px, 5.4vw, 24px)", margin: 0, lineHeight: 1.1 }}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            style={{
              margin: "5px 0 0",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#241c2b",
            }}
          >
            {subtitle}
          </p>
        )}
      </div>

      <div style={{ minWidth: 52, display: "flex", justifyContent: "flex-end", flexShrink: 0 }}>
        {right || <InboxBell size={48} />}
      </div>
    </div>
  );
}
