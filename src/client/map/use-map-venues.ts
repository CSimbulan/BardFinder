"use client";

import { useEffect, useState } from "react";
import { fromMapEntry, type MapVenue, type MapVenueEntry } from "@/lib/venues";

// The last venue list this tab loaded, and its ETag. Pages show it straight away, then check for a
// newer one on every visit: the browser sends the ETag, and an unchanged list comes back as a
// tiny 304 that keeps the same objects (so the map doesn't redraw its pins for nothing).
let latest: { venues: MapVenue[]; etag: string | null } | null = null;
let inFlight: Promise<MapVenue[]> | null = null;

function refreshVenues(): Promise<MapVenue[]> {
  inFlight ??= fetch("/api/venues")
    .then(async (res) => {
      if (!res.ok) throw new Error(`GET /api/venues: HTTP ${res.status}`);
      const etag = res.headers.get("ETag");
      if (latest && etag && etag === latest.etag) return latest.venues;
      const body = (await res.json()) as { venues: MapVenueEntry[] };
      latest = { venues: body.venues.map(fromMapEntry), etag };
      return latest.venues;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Every venue on the map: null while loading; `failed` when it couldn't be loaded. */
export function useMapVenues(): { venues: MapVenue[] | null; failed: boolean } {
  const [state, setState] = useState<{ venues: MapVenue[] | null; failed: boolean }>(() => ({
    venues: latest?.venues ?? null,
    failed: false,
  }));
  useEffect(() => {
    let live = true;
    refreshVenues().then(
      (venues) => live && setState({ venues, failed: false }),
      // Keep showing the list we have if a later check fails.
      () => live && setState((s) => (s.venues ? s : { venues: null, failed: true })),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
