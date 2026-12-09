import { TrophyRoom } from "@/client/player/TrophyRoom";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function AchievementsPage() {
  const user = await requirePlayer("/achievements");
  return (
    <AppFrame user={user}>
      <TrophyRoom />
    </AppFrame>
  );
}
