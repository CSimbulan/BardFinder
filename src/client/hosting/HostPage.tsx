"use client";

import { useQuery } from "@apollo/client/react";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { EventCard } from "@/client/events/DiscoverScreen";
import { EventCardSkeleton, useRsvp } from "@/client/events/shared";
import { HOST_SHOWS_QUERY } from "@/client/operations";
import { torontoDay } from "@/lib/toronto-time";

// A host's link (bard.website/maya): their pop-ups and house shows coming up.

export function HostPage({ hostId, handle }: { hostId: string; handle: string }) {
  const { data, loading } = useQuery(HOST_SHOWS_QUERY, { variables: { hostId } });
  const { show, toast } = useToast(3500);
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const name = data?.hostName ?? handle;
  const shows = data?.hostShows ?? [];
  const today = torontoDay();
  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      {toast}
      <PageHeader title={name} subtitle="Shows they're hosting" />
      <div style={{ padding: "1rem" }}>
        {loading && !data && <EventCardSkeleton />}
        {data && shows.length === 0 && (
          <p style={{ color: "#5d5163", fontSize: "14px" }}>
            Nothing coming up right now. Check back soon!
          </p>
        )}
        {shows.map((e) => (
          <EventCard key={e.id} event={e} today={today} onToggleGoing={toggleRsvp} />
        ))}
      </div>
    </div>
  );
}
