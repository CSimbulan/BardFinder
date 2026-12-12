"use client";

import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CANCEL_EVENT } from "@/client/operations";
import { forgetEventLists } from "./shared";

/**
 * Asks before calling off a show the player created. Open it by giving it an event; it closes
 * itself (Keep Show, Escape, or once cancelled) and calls `onClose` with whether it was cancelled.
 */
export function CancelEventDialog({
  event,
  onClose,
}: {
  event: { id: string; title: string } | null;
  onClose: (cancelled: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [cancelEvent, { loading }] = useMutation(CANCEL_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const done = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (event && !dialog.open) {
      done.current = false;
      setError(null);
      setReason("");
      dialog.showModal();
    }
    if (!event && dialog.open) dialog.close();
  }, [event]);

  const confirm = async () => {
    if (!event) return;
    setError(null);
    try {
      await cancelEvent({ variables: { id: event.id, reason: reason.trim() || null } });
      done.current = true;
      ref.current?.close();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="cancel-event-title"
      className="bf-dialog"
      onClose={() => onClose(done.current)}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h2
          id="cancel-event-title"
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Cancel This Show?
        </h2>
        <p style={{ color: "#241c2b", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
          {event?.title} comes off Discover, the map and the calendar. Everyone going and the bands
          playing get a notice in their Inbox and an email. This can&apos;t be undone.
        </p>
        <label style={{ fontSize: "12px", fontWeight: 700, color: "#241c2b" }}>
          WHY? (optional, shown in the notice)
          <input
            className="bf-input"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. The headliner is sick"
            style={{
              display: "block",
              width: "100%",
              marginTop: 4,
              padding: "9px 12px",
              borderRadius: "0.75rem",
              border: "2px solid #241c2b",
              background: "#fbf4e3",
              boxSizing: "border-box",
              fontWeight: 400,
            }}
          />
        </label>
        {error && (
          <p role="alert" style={{ color: "#a83a2a", fontSize: "13px", margin: 0 }}>
            {error}
          </p>
        )}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="bf-button bf-button-outlined"
          >
            Keep Show
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={loading}
            className="bf-button bf-button-danger"
          >
            Cancel Show
          </button>
        </div>
      </div>
    </dialog>
  );
}
