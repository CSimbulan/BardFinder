"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { NotificationBell } from "@/client/inbox/NotificationBell";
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
        padding: "14px 14px 12px",
        display: "flex",
        alignItems: "center",
        gap: 10,
        background: "#a9c8e2",
        borderBottom: "2.5px solid #241c2b",
      }}
    >
      {/* The menu button sits here (fixed, from AppShell); Back goes beside it. */}
      <div style={{ width: 52, flexShrink: 0 }} aria-hidden />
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
        <h1 className="h-disp" style={{ fontSize: 24, margin: 0, lineHeight: 1.1 }}>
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
        {right || <NotificationBell size={48} />}
      </div>
    </div>
  );
}
