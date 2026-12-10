import { MyArtistScreen } from "@/client/artists/MyArtistScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

/** The player's own artist profile: make or edit it, invites, joining shows by code. */
export default async function MyArtistPage() {
  const user = await requirePlayer("/profile/artist");
  return (
    <AppFrame user={user}>
      <MyArtistScreen />
    </AppFrame>
  );
}
