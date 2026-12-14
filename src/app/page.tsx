import { redirect } from "next/navigation";
import { VerifyEmailBanner } from "@/client/components/auth-forms";
import { Onboarding } from "@/client/components/Onboarding";
import { MapScreen } from "@/client/map/MapScreen";
import { currentUser } from "@/server/auth/session";
import { isStaging } from "@/server/env";
import { AppFrame } from "./app-frame";

/**
 * Signed out: the onboarding screen (saying so after an account was deleted). Signed in: the map,
 * once they've made their character.
 */
export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const user = await currentUser();
  if (!user) {
    return (
      <Onboarding
        accountDeleted={(await searchParams).deleted === "1"}
        signUpsOpen={!isStaging()}
      />
    );
  }
  if (!user.characterCreated) redirect("/character");
  return (
    <AppFrame user={user}>
      <MapScreen banner={user.verified ? null : <VerifyEmailBanner email={user.email} />} />
    </AppFrame>
  );
}
