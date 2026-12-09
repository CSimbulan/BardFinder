import { VerifyEmailBanner } from "@/client/components/auth-forms";
import { AddVenueScreen } from "@/client/venues/AddVenueScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function AddVenuePage() {
  const user = await requirePlayer("/add-venue");
  return (
    <AppFrame user={user}>
      {!user.verified && <VerifyEmailBanner email={user.email} />}
      <AddVenueScreen canSubmit={user.verified} />
    </AppFrame>
  );
}
