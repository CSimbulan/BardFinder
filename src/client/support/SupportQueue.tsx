"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import {
  ADMIN_SUPPORT_REQUESTS_QUERY,
  ANSWER_SUPPORT_REQUEST,
  INBOX_UNREAD_QUERY,
} from "@/client/operations";
import { inputStyle } from "@/client/venues/form-ui";
import type { AdminSupportRequestsQuery } from "@/gql/graphql";
import { noticeAge } from "@/lib/inbox";
import { STATUS_COLOR, STATUS_LABEL } from "./stages";

// Admins' Inbox: support requests still waiting. Each moves along with a note to the player:
// Looking Into It, then Resolve (or Give Venue Back, for a venue taken off them) or Decline.

type Request = AdminSupportRequestsQuery["supportRequests"][number];
type Answer = "LOOKING" | "RESOLVED" | "DECLINED";

const card = {
  background: "rgba(10,10,30,0.9)",
  border: "1px solid rgba(167,139,250,0.4)",
  borderRadius: "1.25rem",
  padding: "14px",
  marginBottom: 10,
} as const;

function SupportCard({
  request,
  onToast,
}: {
  request: Request;
  onToast: (text: string, tone: "green" | "blue" | "red") => void;
}) {
  const [note, setNote] = useState("");
  const [answer, { loading }] = useMutation(ANSWER_SUPPORT_REQUEST, {
    refetchQueries: [ADMIN_SUPPORT_REQUESTS_QUERY, INBOX_UNREAD_QUERY],
  });
  const who = request.from?.playerName ?? "A player";
  const venue = request.venue;
  const ownedByOther = venue?.owner && venue.owner.id !== request.from?.id;
  const canGiveBack = request.kind === "VENUE_REMOVED" && venue && !ownedByOther;

  const send = async (status: Answer, giveVenueBack = false) => {
    try {
      await answer({
        variables: { id: request.id, status, note: note.trim() || null, giveVenueBack },
      });
      onToast(
        giveVenueBack
          ? `${who} runs ${venue?.name} again`
          : status === "LOOKING"
            ? `${who} knows you're on it`
            : status === "RESOLVED"
              ? "Request resolved"
              : "Request declined",
        status === "DECLINED" ? "blue" : "green",
      );
    } catch (err) {
      onToast(errorMessage(err), "red");
    }
  };

  const label = venue ? `${who}'s review of ${venue.name}` : `${who}'s request`;
  return (
    <article style={card} aria-label={label}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <p style={{ color: "white", fontWeight: 800, fontSize: "14px", margin: 0 }}>
          💬 {venue ? `${who} wants ${venue.name} back` : `${who} needs help`}
        </p>
        <span
          style={{
            color: STATUS_COLOR[request.status],
            fontSize: "11px",
            fontWeight: 800,
            whiteSpace: "nowrap",
          }}
        >
          {STATUS_LABEL[request.status]}
        </span>
      </div>
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "11px", margin: "4px 0 0" }}>
        {request.fromAccount
          ? `${request.fromAccount.username} · ${request.fromAccount.email} · `
          : ""}
        {noticeAge(request.createdAt)}
      </p>
      {venue && (
        <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "12px", margin: "6px 0 0" }}>
          {venue.owner
            ? `${venue.owner.playerName} runs ${venue.name} now.`
            : `Nobody runs ${venue.name} now.`}
        </p>
      )}
      <p
        style={{
          color: "rgba(255,255,255,0.75)",
          fontSize: "12px",
          margin: "8px 0 10px",
          whiteSpace: "pre-wrap",
        }}
      >
        {request.message}
      </p>
      <label htmlFor={`support-note-${request.id}`} style={{ position: "absolute", left: -9999 }}>
        Note to {who}
      </label>
      <input
        id={`support-note-${request.id}`}
        className="dark-input"
        style={{ ...inputStyle, marginBottom: 10 }}
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        placeholder={`Note to ${who} (optional)`}
      />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {canGiveBack && (
          <button
            type="button"
            className="bf-button bf-button-primary"
            disabled={loading}
            onClick={() => send("RESOLVED", true)}
          >
            Give Venue Back
          </button>
        )}
        <button
          type="button"
          className={`bf-button ${canGiveBack ? "bf-button-outlined" : "bf-button-primary"}`}
          disabled={loading}
          onClick={() => send("RESOLVED")}
          aria-label={`Resolve: ${label}`}
        >
          Resolve
        </button>
        {request.status === "OPEN" && (
          <button
            type="button"
            className="bf-button bf-button-outlined"
            disabled={loading}
            onClick={() => send("LOOKING")}
            aria-label={`Looking into it: ${label}`}
          >
            Looking Into It
          </button>
        )}
        <button
          type="button"
          className="bf-button bf-button-outlined"
          disabled={loading}
          onClick={() => send("DECLINED")}
          aria-label={`Decline: ${label}`}
        >
          Decline
        </button>
      </div>
    </article>
  );
}

/** The admins' support queue, under Requests in the Inbox. Nothing for other players. */
export function SupportQueue({
  isAdmin,
  onToast,
}: {
  isAdmin: boolean;
  onToast: (text: string, tone: "green" | "blue" | "red") => void;
}) {
  const { data } = useQuery(ADMIN_SUPPORT_REQUESTS_QUERY, {
    skip: !isAdmin,
    fetchPolicy: "cache-and-network",
  });
  const requests = data?.supportRequests ?? [];
  if (!isAdmin || requests.length === 0) return null;
  return (
    <section aria-label="Support requests" style={{ marginBottom: 16 }}>
      <h2
        style={{
          color: "rgba(255,255,255,0.45)",
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.12em",
          margin: "4px 0 10px",
        }}
      >
        SUPPORT ({requests.length})
      </h2>
      {requests.map((r) => (
        <SupportCard key={r.id} request={r} onToast={onToast} />
      ))}
    </section>
  );
}
