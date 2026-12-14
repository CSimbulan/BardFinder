import { VerifyEmailBanner } from "@/client/components/auth-forms";
import { CreateEventScreen } from "@/client/events/EventFormScreen";
import { ONE_OFF_TYPES } from "@/lib/one-offs";
import { requirePlayer } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { VISIBLE_VENUE } from "@/server/venues/queries";
import { AppFrame } from "../app-frame";

export default async function CreateEventPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string }>;
}) {
  const user = await requirePlayer("/create-event");
  // ?venue=… (e.g. "Post your first show" once a venue is added) starts the form there.
  const { venue: venueId } = await searchParams;
  const venue =
    typeof venueId === "string" && venueId.length <= 100
      ? await db().venue.findFirst({
          // Not a pop-up or house show: only its host puts on the show there.
          where: { id: venueId, ...VISIBLE_VENUE, venueType: { notIn: [...ONE_OFF_TYPES] } },
          select: { id: true, name: true },
        })
      : null;
  return (
    <AppFrame user={user}>
      {!user.verified && <VerifyEmailBanner email={user.email} />}
      <CreateEventScreen canCreate={user.verified} venue={venue} />
    </AppFrame>
  );
}
