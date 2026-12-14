"use client";

import { useLazyQuery, useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { EventCardSkeleton, priceText } from "@/client/events/shared";
import {
  INVITE_TO_LINEUP,
  LINEUP_QUERY,
  MOVE_LINEUP_SLOT,
  NEW_EVENT_INVITE_CODE,
  NOTIFY_LINEUP_CHANGE,
  REMOVE_FROM_LINEUP,
  REVIEW_LINEUP_REQUEST,
  SEARCH_ARTISTS_QUERY,
  SET_LINEUP_SET_TIME,
} from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { cardStyle, inputStyle } from "@/client/venues/form-ui";
import { setText } from "./parts";
import type { LineupSlotFieldsFragment } from "@/gql/graphql";
import { LINEUP_MAX, SET_MINUTES_MAX, SET_MINUTES_MIN, setWindowText } from "@/lib/artists";
import { genreLabel } from "@/lib/character";
import { showDay, showTime, torontoClock } from "@/lib/events";

// The organiser's lineup page for one of their shows: the invite code bands use to ask to join,
// inviting artists by name, answering requests, and the running order with set times.

type Slot = LineupSlotFieldsFragment;

const smallTitle: CSSProperties = {
  color: "#5d5163",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  margin: "0 0 10px",
};

const pill = (bg: string, color: string, border = "none"): CSSProperties => ({
  padding: "7px 14px",
  borderRadius: 999,
  background: bg,
  color,
  border,
  fontWeight: 700,
  fontSize: "12px",
  cursor: "pointer",
  whiteSpace: "nowrap",
});
const quietPill = pill(
  "rgba(36,28,43,0.06)",
  "rgba(36,28,43,0.75)",
  "1px solid rgba(36,28,43,0.15)",
);

const rowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "12px 0",
  borderTop: "2px solid #241c2b",
  flexWrap: "wrap",
};

function ArtistName({ slot }: { slot: Slot }) {
  return (
    <Link
      href={`/artists/${slot.artist.id}`}
      style={{ color: "#241c2b", fontWeight: 700, fontSize: "14px", textDecoration: "none" }}
    >
      {slot.artist.name}
      <span
        style={{
          color: "#5d5163",
          fontWeight: 600,
          fontSize: "12px",
          textTransform: "capitalize",
        }}
      >
        {" "}
        · {genreLabel(slot.artist.genre)}
      </span>
    </Link>
  );
}

/** The set time form under a band on the lineup. */
function SetTimeForm({
  slot,
  window,
  onSave,
  onClose,
}: {
  slot: Slot;
  /** "Sets run between 7:00 PM and 11:00 PM" */
  window: string;
  onSave: (startTime: string | null, minutes: number | null) => Promise<boolean>;
  onClose: () => void;
}) {
  const [time, setTime] = useState(slot.setStartsAt ? torontoClock(slot.setStartsAt) : "");
  const [minutes, setMinutes] = useState(slot.setMinutes ? String(slot.setMinutes) : "");
  return (
    <form
      style={{ display: "flex", gap: 8, alignItems: "flex-end", width: "100%", flexWrap: "wrap" }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSave(time || null, minutes ? Number(minutes) : null)) onClose();
      }}
    >
      <div style={{ flex: "1 1 110px" }}>
        <label
          htmlFor={`set-time-${slot.id}`}
          style={{ ...smallTitle, display: "block", margin: "0 0 4px" }}
        >
          SET TIME
        </label>
        <input
          id={`set-time-${slot.id}`}
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          style={inputStyle}
        />
      </div>
      <div style={{ flex: "1 1 90px" }}>
        <label
          htmlFor={`set-minutes-${slot.id}`}
          style={{ ...smallTitle, display: "block", margin: "0 0 4px" }}
        >
          MINUTES
        </label>
        <input
          id={`set-minutes-${slot.id}`}
          type="number"
          inputMode="numeric"
          min={SET_MINUTES_MIN}
          max={SET_MINUTES_MAX}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          placeholder="45"
          style={inputStyle}
        />
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button type="submit" className="bf-button bf-button-primary">
          Save
        </button>
        <button type="button" className="bf-button bf-button-outlined" onClick={onClose}>
          Cancel
        </button>
      </div>
      <p style={{ width: "100%", margin: 0, color: "#5d5163", fontSize: "11px" }}>{window}</p>
    </form>
  );
}

/** Find artists by name and invite them (your own profile goes straight on). */
function InviteArtists({
  eventId,
  slots,
  full,
  onInvite,
}: {
  eventId: string;
  slots: Slot[];
  full: boolean;
  onInvite: (artistId: string, name: string, mine: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [search, { data }] = useLazyQuery(SEARCH_ARTISTS_QUERY);
  useEffect(() => {
    const typed = text.trim();
    if (typed.length < 2) return;
    const wait = setTimeout(() => void search({ variables: { text: typed } }), 250);
    return () => clearTimeout(wait);
  }, [text, search]);
  const results = text.trim().length >= 2 ? (data?.searchArtists ?? []) : [];
  const statusOf = (artistId: string) => slots.find((s) => s.artist.id === artistId)?.status;

  return (
    <section style={cardStyle} aria-labelledby={`invite-title-${eventId}`}>
      <h2 id={`invite-title-${eventId}`} style={smallTitle}>
        INVITE ARTISTS
      </h2>
      <label htmlFor="artist-search" style={{ ...smallTitle, display: "block", margin: "0 0 6px" }}>
        SEARCH BY NAME
      </label>
      <input
        id="artist-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Band or artist name"
        autoComplete="off"
        style={inputStyle}
      />
      {full && (
        <p style={{ color: "#8a6410", fontSize: "12px", margin: "8px 0 0" }}>
          The lineup is full ({LINEUP_MAX} bands, counting invites).
        </p>
      )}
      {results.map((artist) => {
        const status = statusOf(artist.id);
        return (
          <div key={artist.id} style={rowStyle}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ color: "#241c2b", fontWeight: 700, fontSize: "14px", margin: 0 }}>
                {artist.name}
                {artist.mine && <span style={{ color: "#2f6584", fontSize: "12px" }}> (you)</span>}
              </p>
              <p
                style={{
                  color: "#5d5163",
                  fontSize: "12px",
                  margin: 0,
                  textTransform: "capitalize",
                }}
              >
                {genreLabel(artist.genre)}
              </p>
            </div>
            {status === "CONFIRMED" ? (
              <span style={{ color: "#2f7048", fontSize: "12px", fontWeight: 700 }}>
                ✓ On the Lineup
              </span>
            ) : status === "INVITED" ? (
              <span style={{ color: "#8a6410", fontSize: "12px", fontWeight: 700 }}>Invited</span>
            ) : (
              <button
                type="button"
                disabled={full && status !== "REQUESTED"}
                onClick={() => onInvite(artist.id, artist.name, artist.mine)}
                style={pill("#9cc6e6", "#241c2b")}
              >
                {status === "REQUESTED" ? "Approve" : artist.mine ? "Add Me" : "Invite"}
              </button>
            )}
          </div>
        );
      })}
      {text.trim().length >= 2 && data && results.length === 0 && (
        <p style={{ color: "#5d5163", fontSize: "12px", margin: "10px 0 0" }}>
          No artists found. Share your invite code instead!
        </p>
      )}
    </section>
  );
}

export function LineupScreen({ id }: { id: string }) {
  const { data, loading } = useQuery(LINEUP_QUERY, {
    variables: { id },
    fetchPolicy: "cache-and-network",
  });
  const { show, toast } = useToast(3000);
  const [newCode] = useMutation(NEW_EVENT_INVITE_CODE);
  const [invite] = useMutation(INVITE_TO_LINEUP);
  const [review] = useMutation(REVIEW_LINEUP_REQUEST);
  const [remove] = useMutation(REMOVE_FROM_LINEUP, { refetchQueries: [LINEUP_QUERY] });
  const [move] = useMutation(MOVE_LINEUP_SLOT);
  const [setTime] = useMutation(SET_LINEUP_SET_TIME);
  const [notifyBands, { loading: notifying }] = useMutation(NOTIFY_LINEUP_CHANGE);
  const [editingTime, setEditingTime] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Slot | null>(null);
  const codeDialog = useRef<HTMLDialogElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const event = data?.event;

  const act = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      if (done) {
        soundBuy();
        show(done, "green");
      }
      return true;
    } catch (err) {
      soundError();
      show(errorMessage(err), "red");
      return false;
    }
  };

  if (loading && !data) {
    return (
      <>
        <PageHeader title="Lineup" />
        <div style={{ padding: "1rem", maxWidth: 600, margin: "0 auto" }}>
          <EventCardSkeleton />
        </div>
      </>
    );
  }

  if (!event || !event.canManageLineup) {
    return (
      <>
        <PageHeader title="Lineup" />
        <div style={{ padding: "1rem", maxWidth: 600, margin: "0 auto" }}>
          <div style={{ ...cardStyle, textAlign: "center" }}>
            <p style={{ color: "#241c2b", fontWeight: 700, margin: "0 0 12px" }}>
              Only the show&apos;s organiser can change its lineup, until the show has happened.
            </p>
            <Link href={`/event/${id}`} style={{ color: "#2f6584", fontWeight: 700 }}>
              Back to the Show
            </Link>
          </div>
        </div>
      </>
    );
  }

  const lineup = event.lineup;
  const waiting = event.lineupWaiting ?? [];
  const requests = waiting.filter((s) => s.status === "REQUESTED");
  const invited = waiting.filter((s) => s.status === "INVITED");
  const full = lineup.length + invited.length >= LINEUP_MAX;

  return (
    <>
      <PageHeader title="Lineup" subtitle={event.title} />
      <div
        className="page-enter"
        style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}
      >
        {toast}
        <p style={{ color: "#241c2b", fontSize: "13px", margin: "0 0 14px" }}>
          {showDay(event.startsAt, { comma: true })} · {showTime(event.startsAt)} ·{" "}
          {event.venue.name} · {priceText(event, "Free")} ·{" "}
          <Link href={`/event/${event.id}`} style={{ color: "#2f6584", fontWeight: 700 }}>
            View Show
          </Link>
        </p>

        {/* Invite code */}
        <section
          style={{ ...cardStyle, borderColor: "rgba(242,209,132,0.3)" }}
          aria-labelledby="code-title"
        >
          <h2 id="code-title" style={smallTitle}>
            INVITE CODE
          </h2>
          {event.inviteCode ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <p
                data-testid="lineup-invite-code"
                style={{
                  color: "#8a6410",
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 900,
                  fontSize: "2rem",
                  letterSpacing: "0.25em",
                  margin: 0,
                  flex: 1,
                }}
              >
                {event.inviteCode}
              </p>
              <button
                type="button"
                onClick={() =>
                  act(() => navigator.clipboard.writeText(event.inviteCode!), "Code copied")
                }
                style={pill("rgba(242,209,132,0.15)", "#f2d184", "1px solid rgba(242,209,132,0.3)")}
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => codeDialog.current?.showModal()}
                style={quietPill}
              >
                New Code
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => act(() => newCode({ variables: { eventId: event.id } }))}
              className="bf-button bf-button-primary"
            >
              Get Invite Code
            </button>
          )}
          <p style={{ color: "#5d5163", fontSize: "12px", margin: "10px 0 0" }}>
            Share it with bands. They enter it on their artist profile to ask to join, and you
            approve them here.
          </p>
        </section>

        {/* Requests to join */}
        {requests.length > 0 && (
          <section style={cardStyle} aria-labelledby="requests-title">
            <h2 id="requests-title" style={smallTitle}>
              ASKING TO JOIN ({requests.length})
            </h2>
            {requests.map((slot) => (
              <div key={slot.id} style={rowStyle}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <ArtistName slot={slot} />
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    disabled={full}
                    onClick={() =>
                      act(
                        () => review({ variables: { slotId: slot.id, approve: true } }),
                        `${slot.artist.name} is on the lineup`,
                      )
                    }
                    style={pill("#a6d9b9", "#241c2b")}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      act(
                        () => review({ variables: { slotId: slot.id, approve: false } }),
                        "Request declined",
                      )
                    }
                    style={quietPill}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* The running order */}
        <section style={cardStyle} aria-labelledby="lineup-title">
          <h2 id="lineup-title" style={smallTitle}>
            RUNNING ORDER ({lineup.length})
          </h2>
          {lineup.length === 0 && (
            <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
              No bands yet. Invite artists below, or share the invite code.
            </p>
          )}
          {event.lineupChangesUnsent && lineup.length > 0 && (
            <div
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
                padding: "10px 12px",
                margin: "0 0 12px",
                borderRadius: 10,
                background: "rgba(242,209,132,0.25)",
                border: "2px solid #241c2b",
              }}
            >
              <p style={{ flex: "1 1 220px", margin: 0, color: "#241c2b", fontSize: "13px" }}>
                <strong>The bands haven&apos;t been told about your changes yet.</strong> When
                you&apos;re done, each band gets the new running order in their Inbox and by email.
              </p>
              <button
                type="button"
                disabled={notifying}
                className="bf-button bf-button-primary"
                onClick={() =>
                  act(() => notifyBands({ variables: { eventId: event.id } }), "Bands notified")
                }
              >
                Notify Bands
              </button>
            </div>
          )}
          <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {lineup.map((slot, index) => (
              <li key={slot.id} style={rowStyle}>
                <span
                  aria-hidden
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    background: "rgba(156,198,230,0.15)",
                    color: "#2f6584",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: "12px",
                    flexShrink: 0,
                  }}
                >
                  {index + 1}
                </span>
                <div style={{ flex: "1 1 170px", minWidth: 0 }}>
                  <ArtistName slot={slot} />
                  <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
                    {setText(slot) || "No set time yet"}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 4, marginLeft: "auto" }}>
                  <button
                    type="button"
                    aria-label={`Move ${slot.artist.name} earlier`}
                    title="Move Earlier"
                    disabled={index === 0}
                    onClick={() =>
                      act(() => move({ variables: { slotId: slot.id, earlier: true } }))
                    }
                    style={{ ...quietPill, padding: "6px 10px", opacity: index === 0 ? 0.4 : 1 }}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${slot.artist.name} later`}
                    title="Move Later"
                    disabled={index === lineup.length - 1}
                    onClick={() =>
                      act(() => move({ variables: { slotId: slot.id, earlier: false } }))
                    }
                    style={{
                      ...quietPill,
                      padding: "6px 10px",
                      opacity: index === lineup.length - 1 ? 0.4 : 1,
                    }}
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    aria-expanded={editingTime === slot.id}
                    onClick={() => setEditingTime(editingTime === slot.id ? null : slot.id)}
                    style={quietPill}
                  >
                    Set Time
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${slot.artist.name}`}
                    title="Remove"
                    onClick={() => {
                      setRemoving(slot);
                      removeDialog.current?.showModal();
                    }}
                    style={{ ...pill("rgba(242,178,166,0.1)", "#f2b2a6"), padding: "6px 10px" }}
                  >
                    ✕
                  </button>
                </div>
                {editingTime === slot.id && (
                  <SetTimeForm
                    slot={slot}
                    window={setWindowText({
                      startsAt: new Date(event.startsAt),
                      doorsAt: event.doorsAt ? new Date(event.doorsAt) : null,
                      endsAt: event.endsAt ? new Date(event.endsAt) : null,
                    })}
                    onClose={() => setEditingTime(null)}
                    onSave={(startTime, minutes) =>
                      act(
                        () => setTime({ variables: { slotId: slot.id, startTime, minutes } }),
                        "Set time saved",
                      )
                    }
                  />
                )}
              </li>
            ))}
          </ol>
        </section>

        <InviteArtists
          eventId={event.id}
          slots={[...lineup, ...waiting]}
          full={full}
          onInvite={(artistId, name, mine) => {
            const status = waiting.find((s) => s.artist.id === artistId)?.status;
            void act(
              () => invite({ variables: { eventId: event.id, artistId } }),
              mine || status === "REQUESTED" ? `${name} is on the lineup` : `Invited ${name}`,
            );
          }}
        />
        {!data?.myArtistProfile && (
          <p style={{ color: "#5d5163", fontSize: "12px", margin: "0 0 14px" }}>
            Playing this show yourself?{" "}
            <Link href="/profile/artist" style={{ color: "#2f6584", fontWeight: 700 }}>
              Make an artist profile
            </Link>
            , then add yourself here.
          </p>
        )}

        {/* Invites waiting for an answer */}
        {invited.length > 0 && (
          <section style={cardStyle} aria-labelledby="invited-title">
            <h2 id="invited-title" style={smallTitle}>
              WAITING FOR THEM ({invited.length})
            </h2>
            {invited.map((slot) => (
              <div key={slot.id} style={rowStyle}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <ArtistName slot={slot} />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    act(() => remove({ variables: { slotId: slot.id } }), "Invite cancelled")
                  }
                  style={quietPill}
                >
                  Cancel Invite
                </button>
              </div>
            ))}
          </section>
        )}

        <dialog ref={codeDialog} aria-labelledby="new-code-title" className="bf-dialog">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2
              id="new-code-title"
              style={{
                fontFamily: "'Space Mono', monospace",
                fontWeight: 900,
                fontSize: "1.2rem",
                margin: 0,
              }}
            >
              Make a New Code?
            </h2>
            <p style={{ color: "#241c2b", fontSize: "13px", margin: 0 }}>
              The old code stops working. Bands already on the lineup or waiting stay as they are.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button
                type="button"
                className="bf-button bf-button-outlined"
                onClick={() => codeDialog.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className="bf-button bf-button-primary"
                onClick={async () => {
                  codeDialog.current?.close();
                  await act(() => newCode({ variables: { eventId: event.id } }), "New code made");
                }}
              >
                Make New Code
              </button>
            </div>
          </div>
        </dialog>

        <dialog
          ref={removeDialog}
          aria-labelledby="remove-band-title"
          className="bf-dialog"
          onClose={() => setRemoving(null)}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2
              id="remove-band-title"
              style={{
                fontFamily: "'Space Mono', monospace",
                fontWeight: 900,
                fontSize: "1.2rem",
                margin: 0,
              }}
            >
              Remove {removing?.artist.name}?
            </h2>
            <p style={{ color: "#241c2b", fontSize: "13px", margin: 0 }}>
              They come off the lineup. You can invite them again later.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button
                type="button"
                className="bf-button bf-button-outlined"
                onClick={() => removeDialog.current?.close()}
              >
                Keep Them
              </button>
              <button
                type="button"
                className="bf-button bf-button-danger"
                onClick={async () => {
                  const slot = removing;
                  removeDialog.current?.close();
                  if (slot) {
                    await act(
                      () => remove({ variables: { slotId: slot.id } }),
                      `${slot.artist.name} removed`,
                    );
                  }
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </dialog>
      </div>
    </>
  );
}
