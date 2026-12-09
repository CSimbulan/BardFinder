import { DiscoverScreen } from "@/client/events/DiscoverScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function DiscoverPage() {
  const user = await requirePlayer("/discover");
  return (
    <AppFrame user={user}>
      <DiscoverScreen />
    </AppFrame>
  );
}
