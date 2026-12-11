import { HelpScreen } from "@/client/support/HelpScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string }>;
}) {
  const user = await requirePlayer("/help");
  const { venue } = await searchParams;
  return (
    <AppFrame user={user}>
      <HelpScreen venueId={venue ?? null} />
    </AppFrame>
  );
}
