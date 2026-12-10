"use client";

import type { ApolloCache } from "@apollo/client";
import { useMutation } from "@apollo/client/react";
import { useCallback, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { errorMessage } from "@/client/apollo/errors";
import { CHECK_IN_BY_LOCATION, CHECK_IN_WITH_CODE } from "@/client/operations";
import { soundError } from "@/client/sounds";
import type { CheckInRewardFieldsFragment } from "@/gql/graphql";
import { parseCheckInCode } from "@/lib/check-in-code";
import { GPS_RADIUS_M } from "@/lib/check-ins";
import { distanceMeters, type MapVenue } from "@/lib/venues";
import { CheckInReward } from "./CheckInReward";
import { currentFix, type Fix } from "./geolocation";
import { QRScanner } from "./QRScanner";

// Checking in, from any page: the QR scanner (with location as the fallback), then the reward
// screen. The server decides everything; this only asks it and shows the answer. The reward's
// "me" brings back new balances and quests, so pages showing them update by themselves.

export type CheckInVenue = { id: string; name: string };

/** The venue's visit count is out of date after a check-in there. */
function forgetVisits(cache: ApolloCache, venueId: string | undefined) {
  if (!venueId) return;
  cache.evict({
    id: cache.identify({ __typename: "Venue", id: venueId }),
    fieldName: "myCheckIns",
  });
  cache.gc();
}

/**
 * `venues` lets the scanner's location button work without a venue picked (it checks in at the
 * nearest one); pages that always pass a venue can leave it out.
 */
export function useCheckIn({ venues }: { venues?: MapVenue[] | null } = {}) {
  // undefined: scanner closed. null: open for whichever venue the code or location says.
  const [scanFor, setScanFor] = useState<CheckInVenue | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reward, setReward] = useState<CheckInRewardFieldsFragment | null>(null);

  const [withCode] = useMutation(CHECK_IN_WITH_CODE, {
    update: (cache, { data }) => forgetVisits(cache, data?.checkInWithCode.venueId),
  });
  const [byLocation] = useMutation(CHECK_IN_BY_LOCATION, {
    update: (cache, { data }) => forgetVisits(cache, data?.checkInByLocation.venueId),
  });

  const fail = (message: string) => {
    setError(message);
    soundError();
  };

  const done = (result: CheckInRewardFieldsFragment) => {
    setScanFor(undefined);
    setError(null);
    setReward(result);
  };

  const startScan = useCallback((venue?: CheckInVenue) => {
    navigator.vibrate?.(15);
    setError(null);
    setScanFor(venue ?? null);
  }, []);

  const onScan = async (text: string) => {
    if (!parseCheckInCode(text.trim())) {
      fail("That's not a BardFinder check-in code");
      return;
    }
    setBusy(true);
    try {
      const { data } = await withCode({ variables: { code: text } });
      if (data) done(data.checkInWithCode);
    } catch (err) {
      fail(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /** Check in by location at `venue`, or at the nearest venue. Returns why it failed, or null. */
  const checkInHere = useCallback(
    async (venue: CheckInVenue | null): Promise<string | null> => {
      let fix: Fix;
      try {
        fix = await currentFix();
      } catch (err) {
        return (err as Error).message;
      }
      try {
        let venueId = venue?.id;
        if (!venueId) {
          const nearest = (venues ?? [])
            .map((v) => ({ v, d: distanceMeters(fix, v) }))
            .filter(({ d }) => d <= GPS_RADIUS_M)
            .sort((a, b) => a.d - b.d)[0];
          if (!nearest) {
            return `There's no venue within ${GPS_RADIUS_M} m of you. Get closer, or scan the venue's QR code.`;
          }
          venueId = nearest.v.id;
        }
        const { data } = await byLocation({ variables: { venueId, location: fix } });
        if (data) done(data.checkInByLocation);
        return null;
      } catch (err) {
        return errorMessage(err);
      }
    },
    [venues, byLocation],
  );

  const locate = async () => {
    setBusy(true);
    setError(null);
    const problem = await checkInHere(scanFor ?? null);
    setBusy(false);
    if (problem) fail(problem);
  };

  // Rendered at the top of the page, so the scanner and reward cover the nav too (the map page is
  // its own layer, which would otherwise keep them under it).
  const open = scanFor !== undefined || reward !== null;
  const screens = (
    <>
      {scanFor !== undefined && (
        <QRScanner
          onScan={onScan}
          onClose={() => setScanFor(undefined)}
          onUseLocation={locate}
          busy={busy}
          error={error}
          onRetry={() => setError(null)}
        />
      )}
      {reward && <CheckInReward reward={reward} onDismiss={() => setReward(null)} />}
    </>
  );
  const ui: ReactNode =
    open && typeof document !== "undefined" ? createPortal(screens, document.body) : null;

  return { startScan, checkInHere, ui };
}
