import { StoreScreen } from "@/client/player/StoreScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function StorePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePlayer("/store");
  // ?tab=emotes opens on the Emotes (from a locked emote on My Bard).
  const { tab } = await searchParams;
  return (
    <AppFrame user={user}>
      <StoreScreen startOnEmotes={tab === "emotes"} />
    </AppFrame>
  );
}
