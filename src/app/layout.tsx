import type { Metadata, Viewport } from "next";
// H · Simple set: one font everywhere, self-hosted.
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "./globals.css";
import "./art.css";
import { OfflineBanner } from "@/client/components/OfflineBanner";
import { PwaSetup } from "@/client/components/PwaSetup";
import { isStaging } from "@/server/env";

export const metadata: Metadata = {
  title: "BardFinder Toronto",
  description: "Discover live music in Toronto",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "BardFinder" },
  // The test site (staging and branch previews) stays out of search results.
  ...(isStaging() && { robots: { index: false, follow: false } }),
};

// Paper-coloured browser bar, and no pinch-zoom (the map handles its own zoom).
export const viewport: Viewport = {
  themeColor: "#f2e8d3",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        {isStaging() && <StagingBadge />}
        <OfflineBanner />
        <PwaSetup />
      </body>
    </html>
  );
}

/**
 * On the test site only: a small label at the top so nobody mistakes it for the live site. It
 * lets taps through to whatever is underneath.
 */
function StagingBadge() {
  return (
    <div
      role="note"
      style={{
        position: "fixed",
        top: "calc(env(safe-area-inset-top, 0px) + 2px)",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 2147483000,
        pointerEvents: "none",
        padding: "1px 8px",
        borderRadius: 999,
        background: "#241c2b",
        color: "#fbf4e3",
        fontFamily: "'Space Mono', monospace",
        fontSize: "10px",
        fontWeight: 700,
        whiteSpace: "nowrap",
        opacity: 0.85,
      }}
    >
      Staging · test site
    </div>
  );
}
