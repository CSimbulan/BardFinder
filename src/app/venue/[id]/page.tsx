import { VenueScreen } from "@/client/components/VenueScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

export default async function VenuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/venue/${id}`);
  return (
    <AppFrame user={user}>
      <VenueScreen id={id} />
    </AppFrame>
  );
}
