import { FriendScreen } from "@/client/friends/FriendScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

/** A friend's profile. The API only returns friends, so anyone else sees "only your friends". */
export default async function FriendPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/friends/${id}`);
  return (
    <AppFrame user={user}>
      <FriendScreen id={id} />
    </AppFrame>
  );
}
