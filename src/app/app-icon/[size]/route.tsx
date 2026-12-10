import { ImageResponse } from "next/og";
import { appIconDataUrl } from "@/lib/app-icon";

// The install icons the manifest lists: 192 and 512 px, and a "maskable" 512 px one with room
// around the mark, since Android crops it to its own shape. Made once at build time.

const ICONS = {
  "192": { px: 192, options: { rounded: false } },
  "512": { px: 512, options: { rounded: false } },
  maskable: { px: 512, options: { rounded: false, inset: 10 } },
} as const;

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(ICONS).map((size) => ({ size }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const icon = ICONS[(await params).size as keyof typeof ICONS];
  if (!icon) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img>
    <img src={appIconDataUrl(icon.options)} width={icon.px} height={icon.px} alt="" />,
    { width: icon.px, height: icon.px },
  );
}
