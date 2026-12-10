import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Safety headers on every response. A full Content-Security-Policy would need nonces for
  // Next's inline scripts; for now it only stops other sites framing us.
  async headers() {
    const security = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // The map asks for location (GPS check-in) and the camera (QR check-in), on this site only.
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
    ];
    if (process.env.NODE_ENV === "production") {
      // Browsers then use HTTPS only for two years (they ignore this over plain HTTP).
      security.push({
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains",
      });
    }
    return [
      { source: "/:path*", headers: security },
      // The service worker: always checked for a new version, and only allowed to run our code.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
