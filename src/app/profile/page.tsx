import { ProfileScreen } from "@/client/player/ProfileScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** My Bard. ?tab=bag opens the Bag (outfit and gear), ?tab=trophies the trophies. */
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePlayer("/profile");
  const { tab } = await searchParams;
  return (
    <AppFrame user={user}>
      <ProfileScreen startTab={tab === "bag" || tab === "trophies" ? tab : "info"} />
    </AppFrame>
  );
}
