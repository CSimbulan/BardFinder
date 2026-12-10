import { ImageResponse } from "next/og";
import { appIconDataUrl } from "@/lib/app-icon";

// The iPhone and iPad home-screen icon. iOS rounds the corners itself, so it's square here.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img>
    <img src={appIconDataUrl({ rounded: false })} width={size.width} height={size.height} alt="" />,
    size,
  );
}
