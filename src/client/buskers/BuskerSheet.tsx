"use client";

import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import {
  BUSKER_PINS_QUERY,
  DAILY_QUESTS_QUERY,
  END_BUSKER_PIN,
  SPOT_BUSKER,
} from "@/client/operations";
import { currentFix } from "@/client/points/geolocation";
import { soundBuy, soundError } from "@/client/sounds";
import type { BuskerPinFieldsFragment } from "@/gql/graphql";
import { SAME_BUSKER_M, timeLeft, tipSiteName } from "@/lib/buskers";
import { genreColor } from "@/lib/events";
import { distanceMeters } from "@/lib/venues";
import { buskerGenreLabel } from "./labels";

// A busker pin's details, opened by tapping it (the old app used a map popup): who, what genre,
// how long they're on for, a tip link, and "I See Them Too". The busker can end their set; an admin
// can take any pin down.

type Pin = BuskerPinFieldsFragment;

export function BuskerSheet({
  pin,
  isAdmin,
  onClose,
}: {
  pin: Pin | null;
  isAdmin: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const refetch = { refetchQueries: [BUSKER_PINS_QUERY, DAILY_QUESTS_QUERY] };
  const [spot] = useMutation(SPOT_BUSKER, refetch);
  const [end] = useMutation(END_BUSKER_PIN, refetch);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // The pin as it was last shown, so the sheet doesn't empty while it closes. A different pin
  // starts with a clean slate.
  const [shown, setShown] = useState<Pin | null>(pin);
  if (pin && pin !== shown) {
    if (pin.id !== shown?.id) {
      setMessage(null);
      setConfirmRemove(false);
    }
    setShown(pin);
  }

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (pin && !dialog.open) dialog.showModal();
    if (!pin && dialog.open) dialog.close();
  }, [pin]);

  const p = shown;
  const color = genreColor(p?.genre);
  const spotted = p?.kind === "SPOTTED";
  const site = p?.tipUrl ? tipSiteName(p.tipUrl) : null;

  const seeThemToo = async () => {
    if (!p) return;
    setBusy(true);
    setMessage(null);
    try {
      const fix = await currentFix("busker");
      if (distanceMeters(fix, p) > SAME_BUSKER_M) {
        throw new Error(`Get within ${SAME_BUSKER_M} m of them to add your sighting.`);
      }
      await spot({ variables: { input: { ...fix, genre: p.genre } } });
      soundBuy();
      setMessage({ text: "Thanks! Your sighting was added.", ok: true });
    } catch (err) {
      soundError();
      setMessage({ text: errorMessage(err), ok: false });
    } finally {
      setBusy(false);
    }
  };

  const takeDown = async () => {
    if (!p) return;
    setBusy(true);
    try {
      await end({ variables: { id: p.id } });
      ref.current?.close();
    } catch (err) {
      setMessage({ text: errorMessage(err), ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="bf-sheet"
      aria-labelledby="busker-sheet-title"
      onClose={() => {
        setMessage(null);
        setConfirmRemove(false);
        onClose();
      }}
    >
      {p && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <span
              aria-hidden
              style={{
                width: 52,
                height: 52,
                borderRadius: "50%",
                background: `${color}25`,
                border: `2px solid ${color}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.6rem",
                flexShrink: 0,
              }}
            >
              {spotted ? "👀" : "🎵"}
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2
                id="busker-sheet-title"
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 900,
                  fontSize: "1.2rem",
                  margin: "0 0 4px",
                }}
              >
                {spotted ? "Spotted Busker" : p.name}
              </h2>
              <span
                style={{
                  background: `${color}40`,
                  border: `1px solid ${color}`,
                  borderRadius: 999,
                  padding: "1px 8px",
                  fontSize: "11px",
                  color: "#241c2b",
                  fontWeight: 700,
                  textTransform: "capitalize",
                }}
              >
                {buskerGenreLabel(p.genre)}
              </span>
              {p.nearPlace && (
                <span
                  style={{ display: "block", marginTop: 4, fontSize: "12px", color: "#5d5163" }}
                >
                  📍 Playing near {p.nearPlace}
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => ref.current?.close()}
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                border: "2px solid #241c2b",
                background: "#fbf4e3",
                color: "#241c2b",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              ✕
            </button>
          </div>

          {p.description && (
            <p
              style={{
                color: "#241c2b",
                fontSize: "13px",
                margin: "0 0 10px",
                lineHeight: 1.5,
              }}
            >
              {p.description}
            </p>
          )}
          <p style={{ color: "#241c2b", fontSize: "12px", margin: "0 0 14px" }}>
            {spotted ? "Spotted by" : "Live now"}
            {spotted ? ` ${p.sightings} ${p.sightings === 1 ? "player" : "players"}` : ""}
            {!spotted && p.sightings > 0 ? ` · seen by ${p.sightings}` : ""} ·{" "}
            {timeLeft(p.expiresAt)}
          </p>

          {p.tipUrl && (
            <a
              href={p.tipUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                padding: "11px",
                background: "#a6d9b9",
                borderRadius: "0.875rem",
                color: "#241c2b",
                fontWeight: 800,
                fontSize: "14px",
                textDecoration: "none",
                marginBottom: 10,
              }}
            >
              Tip {p.name}
              {site ? ` on ${site}` : ""}
            </a>
          )}

          {message && (
            <p
              role={message.ok ? "status" : "alert"}
              style={{
                color: message.ok ? "#2f7048" : "#a83a2a",
                fontSize: "12px",
                margin: "0 0 10px",
              }}
            >
              {message.text}
            </p>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {!p.mine &&
              (p.spottedByMe ? (
                <p
                  style={{
                    color: "#2f7048",
                    fontSize: "13px",
                    fontWeight: 700,
                    textAlign: "center",
                    margin: 0,
                  }}
                >
                  ✓ You spotted them
                </p>
              ) : (
                <button
                  type="button"
                  className="bf-button bf-button-primary"
                  disabled={busy}
                  onClick={seeThemToo}
                >
                  {busy ? "Finding your location..." : "I See Them Too"}
                </button>
              ))}
            {p.mine && (
              <button
                type="button"
                className="bf-button bf-button-outlined"
                disabled={busy}
                onClick={takeDown}
              >
                {spotted ? "Remove My Pin" : "End My Set"}
              </button>
            )}
            {!p.mine &&
              isAdmin &&
              (confirmRemove ? (
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    justifyContent: "flex-end",
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ color: "#241c2b", fontSize: "12px", flex: 1 }}>
                    Take this pin off the map for everyone?
                  </span>
                  <button
                    type="button"
                    className="bf-button bf-button-outlined"
                    onClick={() => setConfirmRemove(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="bf-button bf-button-danger"
                    disabled={busy}
                    onClick={takeDown}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#a83a2a",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    padding: 6,
                  }}
                >
                  Remove Pin (Admin)
                </button>
              ))}
          </div>
        </>
      )}
    </dialog>
  );
}
