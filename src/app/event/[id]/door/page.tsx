import { DoorScreen } from "@/client/events/DoorScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../../app-frame";

export default async function DoorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/event/${id}/door`);
  return (
    <AppFrame user={user}>
      <DoorScreen eventId={id} />
    </AppFrame>
  );
}
