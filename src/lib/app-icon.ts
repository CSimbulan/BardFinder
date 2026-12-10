// The app icon: the logo mark (a map pin with a music note, as on the onboarding screen) on the
// app's dark background. One drawing for the favicon, the iPhone home-screen icon and the
// install icons. Plain SVG markup so ImageResponse can turn it into a PNG at any size.

/** The icon as SVG markup. `inset` shrinks the mark into the middle (maskable icons get cropped). */
export function appIconSvg({
  inset = 0,
  rounded = true,
}: { inset?: number; rounded?: boolean } = {}) {
  // The mark is drawn in a 56-unit box; inset adds room around it.
  const box = 56 + inset * 2;
  const corner = rounded ? box * 0.22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-inset} ${-inset} ${box} ${box}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#a78bfa"/>
    </linearGradient>
  </defs>
  <rect x="${-inset}" y="${-inset}" width="${box}" height="${box}" rx="${corner}" fill="#0a0a1e"/>
  <circle cx="28" cy="28" r="24" fill="rgba(34,211,238,0.1)" stroke="url(#g)" stroke-width="2"/>
  <path d="M28 10 C20 10 14 16 14 24 C14 34 28 46 28 46 C28 46 42 34 42 24 C42 16 36 10 28 10Z" fill="url(#g)"/>
  <rect x="26" y="18" width="2.5" height="12" rx="1.2" fill="white"/>
  <rect x="26" y="18" width="8" height="2.5" rx="1.2" fill="white"/>
  <ellipse cx="24.5" cy="29" rx="3.5" ry="2.5" fill="white"/>
  <rect x="31.5" y="22" width="2.5" height="2.5" rx="1.2" fill="white"/>
</svg>`;
}

/** The icon as a data URL, for an <img> inside ImageResponse. */
export const appIconDataUrl = (options?: Parameters<typeof appIconSvg>[0]) =>
  `data:image/svg+xml;base64,${Buffer.from(appIconSvg(options)).toString("base64")}`;
