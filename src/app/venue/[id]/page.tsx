import { VenueScreen } from "@/client/components/VenueScreen";
import { requireUser } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

export default async function VenuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/venue/${id}`);
  return (
    <AppFrame user={user}>
      <VenueScreen id={id} />
    </AppFrame>
  );
}
