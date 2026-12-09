"use client";

import { useEffect, useState } from "react";
import { getOpenStatus, type OpenStatus } from "@/lib/opening-hours";

/**
 * "Open now · closes 2 AM" and the week's hours for `hours` (OpenStreetMap format); null while
 * loading or when there are none it can read. Re-checks every minute while the page is open.
 */
export function useOpenStatus(hours: string | null | undefined): OpenStatus | null {
  const [result, setResult] = useState<{ hours: string; status: OpenStatus | null } | null>(null);

  useEffect(() => {
    if (!hours) return;
    let cancelled = false;
    const update = () =>
      void getOpenStatus(hours).then((status) => !cancelled && setResult({ hours, status }));
    update();
    const timer = setInterval(update, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [hours]);

  // A result for other hours (the venue changed) doesn't count.
  return result && result.hours === hours ? result.status : null;
}
