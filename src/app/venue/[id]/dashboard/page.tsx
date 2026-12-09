import { notFound } from "next/navigation";
import { VenueDashboard } from "@/client/venues/VenueDashboard";
import { requirePlayer } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { AppFrame } from "../../../app-frame";

/** A venue's dashboard. Its manager and admins only: anyone else gets "not found". */
export default async function VenueDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/venue/${id}/dashboard`);
  const venue = await db().venue.findUnique({ where: { id }, select: { ownerId: true } });
  if (!venue || !(user.isAdmin || venue.ownerId === user.id)) notFound();
  return (
    <AppFrame user={user}>
      <VenueDashboard id={id} />
    </AppFrame>
  );
}
