import { ProfileScreen } from "@/client/player/ProfileScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function ProfilePage() {
  const user = await requirePlayer("/profile");
  return (
    <AppFrame user={user}>
      <ProfileScreen />
    </AppFrame>
  );
}
