"use client";

import { useEffect, useState } from "react";
import { fromMapEntry, type MapVenue, type MapVenueEntry } from "@/lib/venues";

// The venue list is loaded once per visit and shared by every page that needs it.
let request: Promise<MapVenue[]> | null = null;

function loadVenues(): Promise<MapVenue[]> {
  request ??= fetch("/api/venues")
    .then((res) => {
      if (!res.ok) throw new Error(`GET /api/venues: HTTP ${res.status}`);
      return res.json() as Promise<{ venues: MapVenueEntry[] }>;
    })
    .then((body) => body.venues.map(fromMapEntry))
    .catch((err: unknown) => {
      request = null; // try again next time
      throw err;
    });
  return request;
}

/** Every venue on the map: null while loading; `failed` when it couldn't be loaded. */
export function useMapVenues(): { venues: MapVenue[] | null; failed: boolean } {
  const [state, setState] = useState<{ venues: MapVenue[] | null; failed: boolean }>({
    venues: null,
    failed: false,
  });
  useEffect(() => {
    let live = true;
    loadVenues().then(
      (venues) => live && setState({ venues, failed: false }),
      () => live && setState({ venues: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
