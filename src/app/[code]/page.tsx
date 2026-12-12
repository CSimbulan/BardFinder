import { notFound, redirect } from "next/navigation";
import { isShowCode } from "@/lib/hosting";
import { db } from "@/server/db/client";

// A show's short link (bardfinder.app/k7q3, from a host's post or a poster): opens the show. App
// pages (/map, /discover…) are matched before this, so a code never hides one.

export default async function ShowLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const lower = code.toLowerCase();
  if (!isShowCode(lower)) notFound();
  const event = await db().event.findUnique({ where: { showCode: lower }, select: { id: true } });
  if (!event) notFound();
  redirect(`/event/${event.id}`);
}
