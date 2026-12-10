import { LineupScreen } from "@/client/artists/LineupScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../../app-frame";

/** The organiser's lineup page. The API only lets the show's organiser change it. */
export default async function LineupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/event/${id}/lineup`);
  return (
    <AppFrame user={user}>
      <LineupScreen id={id} />
    </AppFrame>
  );
}
