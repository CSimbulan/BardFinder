import type { MetadataRoute } from "next";

// What a phone needs to install BardFinder on its home screen: name, colours, icons, and to open
// full screen. Served at /manifest.webmanifest, and linked from every page.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "BardFinder Toronto",
    short_name: "BardFinder",
    description: "Discover live music in Toronto",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf4e3",
    theme_color: "#9cc6e6",
    categories: ["music", "entertainment", "lifestyle"],
    icons: [
      { src: "/app-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
