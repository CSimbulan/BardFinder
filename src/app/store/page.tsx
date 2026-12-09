import { StoreScreen } from "@/client/player/StoreScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function StorePage() {
  const user = await requirePlayer("/store");
  return (
    <AppFrame user={user}>
      <StoreScreen />
    </AppFrame>
  );
}
