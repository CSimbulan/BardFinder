import { MyEventsScreen } from "@/client/events/MyEventsScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function MyEventsPage() {
  const user = await requirePlayer("/my-events");
  return (
    <AppFrame user={user}>
      <MyEventsScreen />
    </AppFrame>
  );
}
