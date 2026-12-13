import { StatSheetScreen } from "@/client/player/StatSheetScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../../app-frame";

/** A friend's Stat Sheet (admins: anyone's). The API refuses anyone else. */
export default async function FriendStatsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/friends/${id}/stats`);
  return (
    <AppFrame user={user}>
      <StatSheetScreen playerId={id} />
    </AppFrame>
  );
}
