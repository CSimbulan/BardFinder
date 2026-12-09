import { EventScreen } from "@/client/events/EventScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { saved } = await searchParams;
  const user = await requirePlayer(`/event/${id}`);
  return (
    <AppFrame user={user}>
      <EventScreen id={id} saved={saved === "1"} />
    </AppFrame>
  );
}
