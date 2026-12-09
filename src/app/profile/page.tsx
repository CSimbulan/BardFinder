import { Home } from "@/client/components/Home";
import { requireUser } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/**
 * For now: the player's stats, Change Password and Sign Out. The real profile page replaces it
 * in the next milestone.
 */
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await requireUser("/profile");
  const { saved } = await searchParams;
  return (
    <AppFrame user={user}>
      <Home email={user.email} verified={user.verified} passwordSaved={saved === "password"} />
    </AppFrame>
  );
}
