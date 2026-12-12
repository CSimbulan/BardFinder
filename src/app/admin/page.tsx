import { notFound } from "next/navigation";
import { AdminScreen } from "@/client/venues/AdminScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** The admin page. Anyone who isn't an admin gets "not found". ?tab= opens a tab. */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePlayer("/admin");
  if (!user.isAdmin) notFound();
  const { tab } = await searchParams;
  return (
    <AppFrame user={user}>
      <AdminScreen initialTab={tab} />
    </AppFrame>
  );
}
