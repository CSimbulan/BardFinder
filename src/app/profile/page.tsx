import { redirect } from "next/navigation";
import { ProfileScreen } from "@/client/player/ProfileScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** My Bard. ?tab=trophies opens the trophies; ?tab=bag (old links) goes to the Bag's own page. */
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePlayer("/profile");
  const { tab } = await searchParams;
  if (tab === "bag") redirect("/bag");
  return (
    <AppFrame user={user}>
      <ProfileScreen startTab={tab === "trophies" ? tab : "info"} />
    </AppFrame>
  );
}
