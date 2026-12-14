import type { Metadata, Viewport } from "next";
// H · Simple set: one font everywhere, self-hosted.
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "./globals.css";
import "./art.css";
import { OfflineBanner } from "@/client/components/OfflineBanner";
import { PwaSetup } from "@/client/components/PwaSetup";

export const metadata: Metadata = {
  title: "BardFinder Toronto",
  description: "Discover live music in Toronto",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "BardFinder" },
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
        <OfflineBanner />
        <PwaSetup />
      </body>
    </html>
  );
}
