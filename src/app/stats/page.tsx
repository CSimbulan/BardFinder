import { StatSheetScreen } from "@/client/player/StatSheetScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function StatsPage() {
  const user = await requirePlayer("/stats");
  return (
    <AppFrame user={user}>
      <StatSheetScreen />
    </AppFrame>
  );
}
