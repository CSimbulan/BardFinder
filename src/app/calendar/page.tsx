import { CalendarScreen } from "@/client/events/CalendarScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function CalendarPage() {
  const user = await requirePlayer("/calendar");
  return (
    <AppFrame user={user}>
      <CalendarScreen />
    </AppFrame>
  );
}
