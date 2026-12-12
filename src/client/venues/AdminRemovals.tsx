"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import {
  ADMIN_QUERY,
  DELETE_VENUE,
  KEEP_VENUE,
  VENUES_AWAITING_REMOVAL_QUERY,
} from "@/client/operations";
import { showDay } from "@/lib/events";
import { VenueManagerTools } from "./VenueManagerTools";

// The admin page's Removals tab: venues whose manager deleted their account and left them to
// the admins. They're off the map until an admin keeps one (back on the map, no manager), gives
// it to someone (it's theirs, and back on the map, once they accept) or deletes it. Nothing
// happens on its own when the week is up: they're marked overdue.

type Removal = {
  id: string;
  name: string;
  pendingRemoval: { addedByPlayer: boolean } | null;
};

const day = (iso: string) => showDay(iso, { comma: true });

export function AdminRemovals({ onDone }: { onDone: (text: string, ok: boolean) => void }) {
  const { data, loading } = useQuery(VENUES_AWAITING_REMOVAL_QUERY, {
    fetchPolicy: "cache-and-network",
  });
  const refetch = { refetchQueries: [VENUES_AWAITING_REMOVAL_QUERY, ADMIN_QUERY] };
  const [keep] = useMutation(KEEP_VENUE, refetch);
  const [remove] = useMutation(DELETE_VENUE, refetch);
  const [deleting, setDeleting] = useState<Removal | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const venues = data?.venuesAwaitingRemoval ?? [];

  const act = async (work: () => Promise<unknown>, success: string) => {
    try {
      await work();
      onDone(success, true);
    } catch (err) {
      onDone(errorMessage(err), false);
    }
  };

  if (loading && !data) {
    return <div className="skeleton" style={{ height: 160, borderRadius: "1.25rem" }} />;
  }

  return (
    <div>
      <p style={{ color: "#5d5163", fontSize: "12px", lineHeight: 1.5, margin: "0 0 10px" }}>
        Venues whose manager deleted their account and left them to you. They&apos;re off the map
        until you keep, give away or delete them. Aim for within a week.
      </p>
      {venues.length === 0 && (
        <p style={{ color: "#5d5163", fontSize: "13px", textAlign: "center", padding: "2rem 0" }}>
          🧹 No venues waiting to be removed
        </p>
      )}
      {venues.map((v) => {
        const r = v.pendingRemoval;
        return (
          <section
            key={v.id}
            aria-label={v.name}
            style={{
              background: "rgba(251,244,227,0.9)",
              border: `2px solid ${r?.overdue ? "#a83a2a" : "#241c2b"}`,
              borderRadius: "1.25rem",
              padding: "14px",
              marginBottom: 10,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <Link
                href={`/venue/${v.id}`}
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 800,
                  color: "#241c2b",
                  fontSize: "14px",
                  textDecoration: "none",
                }}
              >
                {v.name}
              </Link>
              {r?.overdue && (
                <span
                  style={{
                    background: "#a83a2a",
                    color: "#fff",
                    borderRadius: 999,
                    padding: "2px 10px",
                    fontSize: "11px",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    alignSelf: "flex-start",
                  }}
                >
                  Overdue
                </span>
              )}
            </div>
            {v.address && (
              <p style={{ color: "#5d5163", fontSize: "11px", margin: 0 }}>📍 {v.address}</p>
            )}
            {r && (
              <p style={{ color: "#241c2b", fontSize: "12px", lineHeight: 1.5, margin: 0 }}>
                Left by{" "}
                <strong>{r.formerUsername ? `@${r.formerUsername}` : "a deleted account"}</strong>
                {r.formerEmail && (
                  <>
                    {" "}
                    ·{" "}
                    <a href={`mailto:${r.formerEmail}`} style={{ color: "#2f6584" }}>
                      {r.formerEmail}
                    </a>
                  </>
                )}
                <br />
                <span style={{ color: r.overdue ? "#a83a2a" : "#5d5163" }}>
                  Left {day(r.requestedAt)} · decide by {day(r.deadline)}
                </span>
              </p>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="bf-button bf-button-primary"
                onClick={() =>
                  act(() => keep({ variables: { venueId: v.id } }), `${v.name} is back on the map`)
                }
              >
                Keep Venue
              </button>
              <button
                type="button"
                className="bf-button bf-button-danger"
                onClick={() => {
                  setDeleting(v);
                  dialog.current?.showModal();
                }}
              >
                Delete Venue
              </button>
            </div>
            <div style={{ borderTop: "1px solid rgba(36,28,43,0.12)", paddingTop: 8 }}>
              <p style={{ color: "#241c2b", fontSize: "12px", fontWeight: 700, margin: "0 0 2px" }}>
                Give to Someone
              </p>
              <p style={{ color: "#5d5163", fontSize: "11px", lineHeight: 1.5, margin: "0 0 6px" }}>
                The former manager under a new account, or anyone else. They get a request in their
                Inbox; once they accept, it&apos;s theirs and back on the map.
              </p>
              <VenueManagerTools venue={v} />
            </div>
          </section>
        );
      })}

      <dialog
        ref={dialog}
        aria-labelledby="delete-venue-title"
        className="bf-dialog"
        onClose={() => setDeleting(null)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2
            id="delete-venue-title"
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 900,
              color: "#241c2b",
              fontSize: "1.2rem",
              margin: 0,
            }}
          >
            Delete {deleting?.name}?
          </h2>
          <p style={{ color: "#241c2b", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
            {deleting?.pendingRemoval?.addedByPlayer
              ? "This deletes the venue with its shows, requests and check-in history. It can't be undone."
              : "This venue comes from a list BardFinder syncs (OpenStreetMap, Ticketmaster or the hand-picked venues), so deleting it would only bring it back. It stays off the map with no manager instead; you can put it back from Hidden."}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
            <button
              type="button"
              className="bf-button bf-button-outlined"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="bf-button bf-button-danger"
              onClick={async () => {
                const target = deleting;
                dialog.current?.close();
                if (!target) return;
                await act(
                  () => remove({ variables: { venueId: target.id } }),
                  target.pendingRemoval?.addedByPlayer
                    ? `${target.name} deleted`
                    : `${target.name} hidden`,
                );
              }}
            >
              Delete
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
