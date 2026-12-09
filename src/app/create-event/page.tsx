import { VerifyEmailBanner } from "@/client/components/auth-forms";
import { CreateEventScreen } from "@/client/events/EventFormScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function CreateEventPage() {
  const user = await requirePlayer("/create-event");
  return (
    <AppFrame user={user}>
      {!user.verified && <VerifyEmailBanner email={user.email} />}
      <CreateEventScreen canCreate={user.verified} />
    </AppFrame>
  );
}
