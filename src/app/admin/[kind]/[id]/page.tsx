import { notFound } from "next/navigation";
import { AdminRecordScreen } from "@/client/admin/AdminRecordScreen";
import { isAdminKind } from "@/lib/admin";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../../../app-frame";

/** Admins and helpers: one venue, show, player or band. Anyone else gets "not found". */
export default async function AdminRecordPage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind, id } = await params;
  const user = await requirePlayer(`/admin/${kind}/${id}`);
  if (!(user.isAdmin || user.isHelper) || !isAdminKind(kind)) notFound();
  return (
    <AppFrame user={user}>
      <AdminRecordScreen kind={kind} id={decodeURIComponent(id)} owner={user.isAdmin} />
    </AppFrame>
  );
}
