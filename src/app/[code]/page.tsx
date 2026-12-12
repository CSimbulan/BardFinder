import { notFound, redirect } from "next/navigation";
import { HostPage } from "@/client/hosting/HostPage";
import { requirePlayer } from "@/server/auth/session";
import { findLink } from "@/server/links";
import { AppFrame } from "../app-frame";

// A short link on the app's address: a show's code (/k7q3, from a host's post or a poster) or a
// link name (/therainbirds, /horseshoe, /maya). App pages (/map, /discover…) are matched before
// this, and are never names (src/lib/handles.ts).

export default async function ShortLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const target = await findLink(decodeURIComponent(code));
  if (!target) notFound();
  if (target.kind !== "host") redirect(target.path);
  const user = await requirePlayer(`/${target.name}`);
  return (
    <AppFrame user={user}>
      <HostPage hostId={target.hostId} handle={target.name} />
    </AppFrame>
  );
}
