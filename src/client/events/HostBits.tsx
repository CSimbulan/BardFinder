"use client";

import Link from "next/link";
import { useMutation } from "@apollo/client/react";
import { useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { HostPill } from "@/client/components/HostStamp";
import { EVENT_QUERY, RATE_SHOW, REPORT_SHOW } from "@/client/operations";
import { REPORT_REASONS } from "@/lib/hosting";

// The hosting parts of a show page: who runs it (with the Approved Host stamp), the host's show
// link to put in their post, thumbs up/down for people who were there, and Report.

type Show = {
  id: string;
  isMine: boolean;
  canEdit: boolean;
  showCode?: string | null;
  host?: { id: string; name: string; approved: boolean } | null;
  canRate?: boolean;
  myRating?: boolean | null;
  reportedByMe?: boolean;
};

type Say = (text: string, tone: "green" | "red" | "blue") => void;

/** "Hosted by Maya [APPROVED HOST]". */
export function HostLine({ event }: { event: Show }) {
  if (!event.host) return null;
  return (
    <p style={{ margin: "0 0 10px", fontSize: "13px", color: "#241c2b" }}>
      🎪 Hosted by <strong>{event.host.name}</strong> {event.host.approved && <HostPill />}
    </p>
  );
}

/** The host's short link, to put in their post caption or bio. */
export function ShowLinkBox({ event, onMessage }: { event: Show; onMessage: Say }) {
  if (!event.showCode || !event.canEdit) return null;
  const host = typeof window === "undefined" ? "" : window.location.host;
  const link = `${host}/${event.showCode}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${link}`);
      onMessage("Link copied ✓", "green");
    } catch {
      onMessage(link, "blue");
    }
  };
  return (
    <div
      style={{
        marginTop: 14,
        border: "2px dashed #241c2b",
        borderRadius: "0.875rem",
        padding: "10px 12px",
        fontSize: "13px",
        color: "#241c2b",
      }}
    >
      <strong>Your show link: </strong>
      <code style={{ fontWeight: 700 }}>{link}</code>
      <p style={{ margin: "4px 0 8px", fontSize: "12px", color: "#5d5163" }}>
        Put it in your post&apos;s caption or your bio: it tells us the post is yours, and fans tap
        it to find the show.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="bf-button" onClick={copy}>
          Copy link
        </button>
        <Link
          href={`/event/${event.id}/poster`}
          className="bf-button"
          style={{ textDecoration: "none" }}
        >
          🖨️ Poster with QR code
        </Link>
      </div>
    </div>
  );
}

/** Thumbs up or down, for people who checked in, in the week after. */
export function RateShow({ event, onMessage }: { event: Show; onMessage: Say }) {
  const [rate, { loading }] = useMutation(RATE_SHOW, {
    refetchQueries: [{ query: EVENT_QUERY, variables: { id: event.id } }],
  });
  if (!event.canRate || event.isMine) return null;
  const send = async (up: boolean) => {
    try {
      await rate({ variables: { eventId: event.id, up } });
      onMessage("Thanks for rating it", "green");
    } catch (err) {
      onMessage(errorMessage(err), "red");
    }
  };
  const button = (up: boolean) => (
    <button
      type="button"
      className="bf-button"
      aria-pressed={event.myRating === up}
      disabled={loading}
      onClick={() => send(up)}
      style={{ background: event.myRating === up ? "#9cc6e6" : undefined }}
    >
      {up ? "👍 Good show" : "👎 Not great"}
    </button>
  );
  return (
    <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <span style={{ fontSize: "13px", fontWeight: 700, color: "#241c2b" }}>You were there:</span>
      {button(true)}
      {button(false)}
    </div>
  );
}

/** A quiet Report link and the dialog it opens. */
export function ReportShow({ event, onMessage }: { event: Show; onMessage: Say }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [report, { loading }] = useMutation(REPORT_SHOW, {
    refetchQueries: [{ query: EVENT_QUERY, variables: { id: event.id } }],
  });
  if (event.isMine || event.canEdit) return null;
  if (event.reportedByMe) {
    return (
      <p style={{ textAlign: "center", fontSize: "12px", color: "#5d5163", marginTop: 16 }}>
        You reported this show. An admin will look at it.
      </p>
    );
  }
  const send = async () => {
    if (!reason) return;
    try {
      await report({ variables: { eventId: event.id, reason, note: note.trim() || null } });
      dialog.current?.close();
      onMessage("Reported. Thanks for telling us.", "blue");
    } catch (err) {
      onMessage(errorMessage(err), "red");
    }
  };
  return (
    <>
      <p style={{ textAlign: "center", marginTop: 16 }}>
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          style={{
            background: "none",
            border: "none",
            color: "#5d5163",
            fontSize: "12px",
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          ⚑ Report this show
        </button>
      </p>
      <dialog ref={dialog} className="bf-dialog" aria-labelledby="report-title">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 id="report-title" style={{ margin: 0, fontSize: "1.1rem", color: "#241c2b" }}>
            What&apos;s wrong?
          </h2>
          {REPORT_REASONS.map((r) => (
            <label key={r.value} style={{ fontSize: "13px", color: "#241c2b" }}>
              <input
                type="radio"
                name="report-reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
                style={{ marginRight: 8 }}
              />
              {r.label}
            </label>
          ))}
          <textarea
            aria-label="More about it (optional)"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="More about it (optional)"
            style={{
              padding: "9px 12px",
              borderRadius: "0.75rem",
              border: "2px solid #241c2b",
              background: "#fbf4e3",
            }}
          />
          <p style={{ margin: 0, fontSize: "11px", color: "#5d5163" }}>
            The host isn&apos;t told who reported it. In danger? Call 911.
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              className="bf-button bf-button-outlined"
              onClick={() => dialog.current?.close()}
            >
              Never mind
            </button>
            <button
              type="button"
              className="bf-button bf-button-danger"
              disabled={!reason || loading}
              onClick={send}
            >
              Send report
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
