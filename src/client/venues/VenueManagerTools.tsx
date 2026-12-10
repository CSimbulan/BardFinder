"use client";

import { useMutation } from "@apollo/client/react";
import { useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import {
  CANCEL_VENUE_MANAGER_INVITE,
  INVITE_VENUE_MANAGER,
  REMOVE_VENUE_MANAGER,
} from "@/client/operations";
import { inputStyle } from "./form-ui";

// Admins: who runs a venue, and changing it. A new manager gets a request in their Inbox and
// runs the venue once they accept; removing a manager is immediate.

type Account = { username: string; email: string } | null;

export type OwnerVenue = {
  id: string;
  owner: { playerName: string } | null;
  ownerAccount: Account;
  pendingManagerInvite: {
    id: string;
    to: { playerName: string } | null;
    toAccount: Account;
  } | null;
};

const accountText = (account: Account) =>
  account ? `@${account.username} · ${account.email}` : "";

export function VenueManagerTools({ venue }: { venue: OwnerVenue }) {
  const [invite, { loading: inviting }] = useMutation(INVITE_VENUE_MANAGER);
  const [cancel, { loading: cancelling }] = useMutation(CANCEL_VENUE_MANAGER_INVITE);
  const [remove, { loading: removing }] = useMutation(REMOVE_VENUE_MANAGER);
  const [who, setWho] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const busy = inviting || cancelling || removing;
  const pending = venue.pendingManagerInvite;
  const inputId = `manager-${venue.id}`;

  const run = async (work: () => Promise<unknown>, success: string) => {
    setMessage(null);
    try {
      await work();
      setMessage({ text: success, ok: true });
      return true;
    } catch (err) {
      setMessage({ text: errorMessage(err), ok: false });
      return false;
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "12px", margin: 0 }}>
        {venue.owner ? (
          <>
            Run by <strong style={{ color: "white" }}>{venue.owner.playerName}</strong>
            <span style={{ color: "rgba(255,255,255,0.45)" }}>
              {" "}
              {accountText(venue.ownerAccount)}
            </span>
          </>
        ) : (
          "No manager yet."
        )}
      </p>
      {pending && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
            color: "#fbbf24",
            fontSize: "12px",
          }}
        >
          <span style={{ flex: "1 1 160px" }}>
            ⏳ Waiting for {pending.to?.playerName ?? "a player"}{" "}
            <span style={{ color: "rgba(255,255,255,0.45)" }}>
              {accountText(pending.toAccount)}
            </span>
          </span>
          <button
            type="button"
            className="bf-button bf-button-outlined"
            disabled={busy}
            onClick={() =>
              run(() => cancel({ variables: { venueId: venue.id } }), "Request taken back.")
            }
          >
            Take Back
          </button>
        </div>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const sent = await run(
            () => invite({ variables: { venueId: venue.id, who: who.trim() } }),
            "Request sent to their Inbox.",
          );
          if (sent) setWho("");
        }}
        style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        <label htmlFor={inputId} style={{ position: "absolute", left: -9999 }}>
          New Manager&apos;s Username or Email
        </label>
        <input
          id={inputId}
          value={who}
          onChange={(e) => setWho(e.target.value)}
          placeholder="Username or account email"
          autoComplete="off"
          style={{ ...inputStyle, flex: "1 1 180px", width: "auto" }}
        />
        <button
          type="submit"
          className="bf-button bf-button-primary"
          disabled={busy || !who.trim()}
        >
          {venue.owner ? "Change Manager" : "Set Manager"}
        </button>
      </form>
      {venue.owner && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(() => remove({ variables: { venueId: venue.id } }), "Manager removed.")
          }
          className="bf-button bf-button-outlined"
        >
          Remove Manager
        </button>
      )}
      {message && (
        <p
          role="status"
          style={{ color: message.ok ? "#86efac" : "#fca5a5", fontSize: "12px", margin: 0 }}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
