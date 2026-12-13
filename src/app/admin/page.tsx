import { notFound } from "next/navigation";
import { HelperAdminScreen } from "@/client/admin/HelperAdminScreen";
import { AdminScreen } from "@/client/venues/AdminScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** The admin page (helpers get the search only). Anyone else gets "not found". ?tab= opens a tab. */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePlayer("/admin");
  if (!user.isAdmin && !user.isHelper) notFound();
  const { tab } = await searchParams;
  return (
    <AppFrame user={user}>
      {user.isAdmin ? <AdminScreen initialTab={tab} /> : <HelperAdminScreen />}
    </AppFrame>
  );
}
