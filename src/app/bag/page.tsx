import { EditCharacterScreen } from "@/client/player/EditCharacterScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** The Bag: outfit, gear and look. My Bard's Bag button opens it. */
export default async function BagPage() {
  const user = await requirePlayer("/bag");
  return (
    <AppFrame user={user}>
      <EditCharacterScreen />
    </AppFrame>
  );
}
