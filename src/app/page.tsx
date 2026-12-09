import { VerifyEmailBanner } from "@/client/components/auth-forms";
import { Onboarding } from "@/client/components/Onboarding";
import { MapScreen } from "@/client/map/MapScreen";
import { currentUser } from "@/server/auth/session";
import { AppFrame } from "./app-frame";

/** Signed out: the onboarding screen. Signed in: the map. */
export default async function RootPage() {
  const user = await currentUser();
  if (!user) return <Onboarding />;
  return (
    <AppFrame user={user}>
      <MapScreen banner={user.verified ? null : <VerifyEmailBanner email={user.email} />} />
    </AppFrame>
  );
}
