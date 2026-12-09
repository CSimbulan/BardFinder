import { ArtistScreen } from "@/client/events/ArtistScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../app-frame";

/** Route params can arrive still percent-encoded; names never contain a bare "%" sequence. */
function decodeName(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default async function ArtistPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const user = await requirePlayer(`/artist/${name}`);
  return (
    <AppFrame user={user}>
      <ArtistScreen name={decodeName(name)} />
    </AppFrame>
  );
}
