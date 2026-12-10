"use client";

import type { ApolloCache } from "@apollo/client";
import { useMutation } from "@apollo/client/react";
import { useCallback, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { errorMessage } from "@/client/apollo/errors";
import { CHECK_IN_WITH_CODE } from "@/client/operations";
import { soundError } from "@/client/sounds";
import type { CheckInRewardFieldsFragment } from "@/gql/graphql";
import { parseCheckInCode } from "@/lib/check-in-code";
import { CheckInReward } from "./CheckInReward";
import { QRScanner } from "./QRScanner";

// Checking in, from any page: the QR scanner, then the reward screen. Check-ins are by the
// venue's QR code only, on the honour system, and only while a show is on there. The server decides everything; this only asks it and shows the answer. The reward's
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

export function useCheckIn() {
  // undefined: scanner closed. null: open for whichever venue the code says.
  const [scanFor, setScanFor] = useState<CheckInVenue | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reward, setReward] = useState<CheckInRewardFieldsFragment | null>(null);

  const [withCode] = useMutation(CHECK_IN_WITH_CODE, {
    update: (cache, { data }) => forgetVisits(cache, data?.checkInWithCode.venueId),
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

  // Rendered at the top of the page, so the scanner and reward cover the nav too (the map page is
  // its own layer, which would otherwise keep them under it).
  const open = scanFor !== undefined || reward !== null;
  const screens = (
    <>
      {scanFor !== undefined && (
        <QRScanner
          onScan={onScan}
          onClose={() => setScanFor(undefined)}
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

  return { startScan, ui };
}
