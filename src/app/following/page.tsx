import { FollowingScreen } from "@/client/artists/FollowingScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function FollowingPage() {
  const user = await requirePlayer("/following");
  return (
    <AppFrame user={user}>
      <FollowingScreen />
    </AppFrame>
  );
}
