import { ImageResponse } from "next/og";
import { appIconDataUrl } from "@/lib/app-icon";

// The browser tab icon.
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img>
    <img src={appIconDataUrl()} width={size.width} height={size.height} alt="" />,
    size,
  );
}
