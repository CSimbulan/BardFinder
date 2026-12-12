import { DiscoverScreen } from "@/client/events/DiscoverScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/**
 * The Shows page, and the one place to search: ?q= fills the box, ?focus=1 puts the cursor in it,
 * ?view=mine opens the My shows side.
 */
export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; focus?: string; view?: string }>;
}) {
  const user = await requirePlayer("/discover");
  const { q, focus, view } = await searchParams;
  return (
    <AppFrame user={user}>
      <DiscoverScreen
        startQuery={q?.slice(0, 100) ?? ""}
        focus={focus === "1"}
        startView={view === "mine" ? "mine" : "all"}
      />
    </AppFrame>
  );
}
