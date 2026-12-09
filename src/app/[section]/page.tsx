import { notFound } from "next/navigation";
import { ComingSoon } from "@/client/components/ComingSoon";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** Pages the nav and drawer link to that haven't been rebuilt yet, with their titles. */
const NOT_YET_BUILT: Record<string, string> = {
  discover: "Discover",
  "my-events": "My Events",
  friends: "Friends",
  "add-venue": "Add Venue",
  calendar: "Calendar",
};

export default async function NotYetBuiltPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const title = NOT_YET_BUILT[section];
  if (!title) notFound();
  const user = await requirePlayer(`/${section}`);
  return (
    <AppFrame user={user}>
      <ComingSoon title={title} />
    </AppFrame>
  );
}
