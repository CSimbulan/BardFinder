import { EditEventScreen } from "@/client/events/EventFormScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../../app-frame";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/event/${id}/edit`);
  return (
    <AppFrame user={user}>
      <EditEventScreen id={id} />
    </AppFrame>
  );
}
