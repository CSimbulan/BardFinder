import { notFound } from "next/navigation";
import { AdminScreen } from "@/client/venues/AdminScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** The admin page. Anyone who isn't an admin gets "not found". */
export default async function AdminPage() {
  const user = await requirePlayer("/admin");
  if (!user.isAdmin) notFound();
  return (
    <AppFrame user={user}>
      <AdminScreen />
    </AppFrame>
  );
}
