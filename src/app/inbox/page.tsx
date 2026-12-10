import { InboxScreen } from "@/client/inbox/InboxScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function InboxPage() {
  const user = await requirePlayer("/inbox");
  return (
    <AppFrame user={user}>
      <InboxScreen />
    </AppFrame>
  );
}
