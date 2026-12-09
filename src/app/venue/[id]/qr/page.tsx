import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { VenueQrCard } from "@/client/components/VenueQrCard";
import { checkInCode } from "@/lib/check-in-code";
import { venuePoints } from "@/lib/venues";
import { requirePlayer } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { VISIBLE_VENUE } from "@/server/venues/queries";
import { AppFrame } from "../../../app-frame";

/**
 * A venue's printable check-in QR code. Its manager and admins only: anyone else gets "not found", so the page
 * doesn't even say whether the venue exists. The code holds the venue's secret token, made into
 * an image here on the server.
 */
export default async function VenueQrPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/venue/${id}/qr`);
  const venue = await db().venue.findFirst({
    where: { id, ...VISIBLE_VENUE },
    select: {
      id: true,
      name: true,
      address: true,
      venueType: true,
      qrPoints: true,
      qrToken: true,
      ownerId: true,
    },
  });
  if (!venue || !(user.isAdmin || venue.ownerId === user.id)) notFound();

  const svg = await QRCode.toString(checkInCode(venue.id, venue.qrToken), {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0f172a", light: "#ffffff" },
  });
  return (
    <AppFrame user={user}>
      <VenueQrCard
        name={venue.name}
        address={venue.address}
        venueType={venue.venueType}
        points={venuePoints(venue)}
        qrSvg={svg}
      />
    </AppFrame>
  );
}
