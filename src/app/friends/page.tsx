import { FriendsScreen } from "@/client/friends/FriendsScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function FriendsPage() {
  const user = await requirePlayer("/friends");
  return (
    <AppFrame user={user}>
      <FriendsScreen />
    </AppFrame>
  );
}
