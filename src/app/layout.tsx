import type { Metadata, Viewport } from "next";
// The old app's fonts and weights, self-hosted under their own names (pages refer to
// "Poppins" and "Inter" in inline styles).
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/poppins/900.css";
import "./globals.css";
import { OfflineBanner } from "@/client/components/OfflineBanner";
import { PwaSetup } from "@/client/components/PwaSetup";

export const metadata: Metadata = {
  title: "BardFinder Toronto",
  description: "Discover live music in Toronto",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "BardFinder" },
};

// As in the old app: cyan browser bar, and no pinch-zoom (the map handles its own zoom).
export const viewport: Viewport = {
  themeColor: "#22d3ee",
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
