import { ArtistProfileScreen } from "@/client/artists/ArtistProfileScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

/** An artist profile's public page. */
export default async function ArtistProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/artists/${id}`);
  return (
    <AppFrame user={user}>
      <ArtistProfileScreen id={id} />
    </AppFrame>
  );
}
