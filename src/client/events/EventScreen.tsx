"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { setText } from "@/client/artists/parts";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import {
  EVENT_QUERY,
  HIDE_EVENT,
  ME_QUERY,
  INBOX_UNREAD_QUERY,
  PUBLISH_EVENT,
  RESPOND_TO_SHOW_REQUEST,
  RESTORE_EVENT,
  UNPUBLISH_EVENT,
} from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { genreColor, showDate, showLongDay, showTime } from "@/lib/events";
import { torontoDay } from "@/lib/toronto-time";
import { CancelEventDialog } from "./CancelEventDialog";
import {
  artistPath,
  forgetEventLists,
  hasHeadliner,
  isTonight,
  mainGenre,
  priceColor,
  priceText,
  ticketLabel,
  ticketLink,
  useRsvp,
} from "./shared";

// One show's page: what the old app showed on a venue's TONIGHT card, plus the description, for
// any date. It's where Create Event leads, and where whoever runs the show (its creator, the
// venue's manager or an admin) can edit, unpublish or cancel it. Admins can take it down and put
// it back.

const card: CSSProperties = {
  background: "rgba(10,10,30,0.9)",
  border: "1px solid rgba(34,211,238,0.2)",
  borderRadius: "1.25rem",
  padding: "1.25rem",
  marginBottom: 14,
};

const NOTICES = {
  CANCELLED: ["This show was cancelled.", "rgba(239,68,68,0.15)", "rgba(239,68,68,0.4)", "#fca5a5"],
  HIDDEN: [
    "An admin took this show down. Only you can see it.",
    "rgba(239,68,68,0.15)",
    "rgba(239,68,68,0.4)",
    "#fca5a5",
  ],
  // The organiser sees the first; whoever answers for the venue sees the second.
  PENDING: [
    "Waiting for the venue to say yes. Only you can see it for now: invite bands meanwhile.",
    "rgba(251,191,36,0.12)",
    "rgba(251,191,36,0.35)",
    "#fde68a",
  ],
  REQUEST: [
    "This show wants to go on at your venue. Say yes to list it, or no.",
    "rgba(251,191,36,0.12)",
    "rgba(251,191,36,0.35)",
    "#fde68a",
  ],
  DECLINED: [
    "The venue said no. Edit the show to pick another venue, and we'll ask them.",
    "rgba(239,68,68,0.15)",
    "rgba(239,68,68,0.4)",
    "#fca5a5",
  ],
  // Whoever runs the show sees the first; people going see the second.
  DRAFT: [
    "Unpublished: it's off the listings while you change it. People going see it's on hold.",
    "rgba(251,191,36,0.12)",
    "rgba(251,191,36,0.35)",
    "#fde68a",
  ],
  ON_HOLD: [
    "On hold: the organiser took this show off the listings for now. We'll tell you when it's back.",
    "rgba(251,191,36,0.12)",
    "rgba(251,191,36,0.35)",
    "#fde68a",
  ],
  // Only admins can open these.
  REMOVED: [
    "Ticketmaster stopped listing this show, so it's off the app.",
    "rgba(239,68,68,0.15)",
    "rgba(239,68,68,0.4)",
    "#fca5a5",
  ],
} as const;

/** "Ann is going", "Ann and Bob are going", "Ann, Bob and 2 more friends are going". */
function friendsText(names: string[]): string {
  if (names.length === 1) return `${names[0]} is going`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are going`;
  const more = names.length - 2;
  return `${names[0]}, ${names[1]} and ${more} more ${more === 1 ? "friend" : "friends"} are going`;
}

export function EventScreen({ id, saved }: { id: string; saved: boolean }) {
  const router = useRouter();
  const { data, loading } = useQuery(EVENT_QUERY, { variables: { id } });
  const { data: meData } = useQuery(ME_QUERY);
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const [cancelling, setCancelling] = useState(false);
  const [hideEvent, { loading: hiding }] = useMutation(HIDE_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const [unpublishEvent, { loading: unpublishing }] = useMutation(UNPUBLISH_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const [publishEvent, { loading: publishing }] = useMutation(PUBLISH_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const [restoreEvent, { loading: restoring }] = useMutation(RESTORE_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const [answerRequest, { loading: answering }] = useMutation(RESPOND_TO_SHOW_REQUEST, {
    refetchQueries: [INBOX_UNREAD_QUERY],
    update: (cache) => forgetEventLists(cache),
  });
  const hideDialog = useRef<HTMLDialogElement>(null);
  const event = data?.event;

  // "Saved" after Edit Event, once; then drop ?saved from the address.
  const shown = useRef(false);
  useEffect(() => {
    if (saved && !shown.current) {
      shown.current = true;
      show("Changes saved ✓", "green");
      router.replace(`/event/${id}`, { scroll: false });
    }
  }, [saved, id, router, show]);

  if (!event) {
    return (
      <div style={{ padding: "0 0 2rem", textAlign: "center" }}>
        <PageHeader title="🎤 Event" />
        {loading ? (
          <div style={{ padding: "1rem", maxWidth: 600, margin: "0 auto" }}>
            <div className="skeleton" style={{ height: 320, borderRadius: "1.25rem" }} />
          </div>
        ) : (
          <p style={{ color: "rgba(255,255,255,0.4)", marginTop: "4rem" }}>Event not found.</p>
        )}
      </div>
    );
  }

  const today = torontoDay();
  const genre = mainGenre(event);
  const color = genreColor(genre);
  const tickets = ticketLink(event);
  const upcoming = showDate(event.startsAt) >= today;
  const active = event.status === "ACTIVE";
  const canChange = event.canEdit;
  const notice =
    event.status === "ACTIVE"
      ? null
      : NOTICES[
          event.status === "DRAFT" && !canChange
            ? "ON_HOLD"
            : event.canDecide
              ? "REQUEST"
              : event.status
        ];

  /** Runs a status change and says how it went. */
  const change = async (run: () => Promise<unknown>, done: string) => {
    try {
      await run();
      show(done, "green");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const hide = async () => {
    try {
      await hideEvent({ variables: { id } });
      hideDialog.current?.close();
      show("Event hidden", "blue");
    } catch (err) {
      hideDialog.current?.close();
      show(errorMessage(err), "red");
    }
  };

  return (
    <>
      <PageHeader title="🎤 Event" />
      <div
        className="page-enter"
        style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}
      >
        {toast}
        <CancelEventDialog
          event={cancelling ? event : null}
          onClose={(cancelled) => {
            setCancelling(false);
            if (cancelled) show("Show cancelled", "blue");
          }}
        />

        {notice && (
          <div
            role="status"
            style={{
              background: notice[1],
              border: `1px solid ${notice[2]}`,
              color: notice[3],
              borderRadius: "1rem",
              padding: "10px 14px",
              fontSize: "13px",
              fontWeight: 700,
              marginBottom: 14,
              textAlign: "center",
            }}
          >
            {notice[0]}
            {event.canDecide && (
              <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 10 }}>
                <button
                  type="button"
                  className="bf-button bf-button-primary"
                  disabled={answering}
                  onClick={() =>
                    change(
                      () => answerRequest({ variables: { id, accept: true } }),
                      "The show is on",
                    )
                  }
                >
                  ✓ Say Yes
                </button>
                <button
                  type="button"
                  className="bf-button bf-button-outlined"
                  disabled={answering}
                  onClick={() =>
                    change(
                      () => answerRequest({ variables: { id, accept: false } }),
                      "Show declined",
                    )
                  }
                >
                  ✕ Say No
                </button>
              </div>
            )}
          </div>
        )}

        <article style={card}>
          {isTonight(event, today) && active && (
            <span
              style={{
                background: "linear-gradient(135deg,#fbbf24,#f59e0b)",
                borderRadius: 999,
                padding: "2px 8px",
                fontSize: "10px",
                fontWeight: 800,
                color: "white",
                display: "inline-block",
                marginBottom: 8,
              }}
            >
              TONIGHT
            </span>
          )}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <h1
                style={{
                  fontFamily: "Poppins,sans-serif",
                  fontWeight: 900,
                  color: "white",
                  fontSize: "1.4rem",
                  margin: "0 0 4px",
                  overflowWrap: "anywhere",
                }}
              >
                {event.title}
              </h1>
              {hasHeadliner(event) && (
                <Link
                  href={artistPath(event.artistName)}
                  style={{
                    color: "#22d3ee",
                    fontWeight: 700,
                    fontSize: "14px",
                    textDecoration: "none",
                  }}
                >
                  🎤 {event.artistName}
                </Link>
              )}
              {genre && (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      background: `${color}20`,
                      border: `1px solid ${color}40`,
                      borderRadius: 999,
                      padding: "2px 10px",
                      fontSize: "10px",
                      fontWeight: 700,
                      color,
                      textTransform: "capitalize",
                    }}
                  >
                    {genreLabel(genre)}
                  </span>
                </div>
              )}
            </div>
            <p
              style={{
                color: priceColor(event),
                fontWeight: 900,
                fontSize: "1.2rem",
                margin: 0,
                fontFamily: "Poppins,sans-serif",
                flexShrink: 0,
              }}
            >
              {priceText(event, "Free")}
            </p>
          </div>

          <p style={{ color: "white", fontWeight: 700, margin: "0 0 10px", fontSize: "14px" }}>
            📅 {showLongDay(event.startsAt)}
          </p>

          {/* Times */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            {(
              [
                ["🚪", "DOORS", event.doorsAt ? showTime(event.doorsAt) : "TBA", "#22d3ee"],
                ["🎵", "SHOW", showTime(event.startsAt), "#a855f7"],
                ["🌙", "ENDS", event.endsAt ? showTime(event.endsAt) : "TBA", "#fbbf24"],
              ] as const
            ).map(([icon, label, value, c]) => (
              <div
                key={label}
                style={{
                  background: `${c}10`,
                  border: `1px solid ${c}30`,
                  borderRadius: "0.875rem",
                  padding: "10px 14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  minWidth: 0,
                }}
              >
                <span aria-hidden style={{ fontSize: "1.1rem" }}>
                  {icon}
                </span>
                <span
                  style={{
                    color: "rgba(255,255,255,0.4)",
                    fontSize: "9px",
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                  }}
                >
                  {label}
                </span>
                <span
                  style={{
                    color: "white",
                    fontWeight: 800,
                    fontSize: "13px",
                    fontFamily: "Poppins,sans-serif",
                  }}
                >
                  {value}
                </span>
              </div>
            ))}
          </div>

          {event.description && (
            <p
              style={{
                color: "rgba(255,255,255,0.65)",
                fontSize: "13px",
                lineHeight: 1.6,
                margin: "14px 0 0",
                whiteSpace: "pre-line",
              }}
            >
              {event.description}
            </p>
          )}

          {/* Venue */}
          <Link href={`/venue/${event.venue.id}`} style={{ textDecoration: "none" }}>
            <div
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "0.75rem",
                padding: "8px 12px",
                margin: "14px 0 10px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <p style={{ color: "white", fontWeight: 700, margin: 0, fontSize: "13px" }}>
                  📍 {event.venue.name}
                </p>
                {event.venue.address && (
                  <p style={{ color: "rgba(255,255,255,0.35)", margin: 0, fontSize: "11px" }}>
                    {event.venue.address}
                  </p>
                )}
              </div>
              <span style={{ color: "#22d3ee", fontSize: "13px" }}>→</span>
            </div>
          </Link>

          {/* Going + tickets */}
          {active && upcoming && (
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                aria-pressed={event.isGoing}
                onClick={() => toggleRsvp(event)}
                style={{
                  flex: 1,
                  padding: "9px",
                  background: event.isGoing
                    ? "linear-gradient(135deg,#22c55e,#16a34a)"
                    : "rgba(255,255,255,0.05)",
                  border: `1px solid ${event.isGoing ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.12)"}`,
                  borderRadius: 999,
                  color: "white",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                {event.isGoing ? "✓ I'm Going!" : "+ I'm Going"}
              </button>
              {tickets && (
                <a
                  href={tickets}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    flex: 1,
                    padding: "9px",
                    background: "rgba(251,191,36,0.15)",
                    border: "1px solid rgba(251,191,36,0.3)",
                    borderRadius: 999,
                    color: "#fbbf24",
                    fontWeight: 700,
                    fontSize: "12px",
                    textDecoration: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  🎟️ {ticketLabel(event)}
                </a>
              )}
            </div>
          )}
          {event.goingCount > 0 && (
            <p
              style={{
                color: "rgba(255,255,255,0.35)",
                fontSize: "11px",
                margin: "10px 0 0",
                textAlign: "center",
              }}
            >
              {event.goingCount} {event.goingCount === 1 ? "player" : "players"} going
            </p>
          )}
          {event.friendsGoing.length > 0 && (
            <p
              style={{
                color: "#67e8f9",
                fontSize: "12px",
                fontWeight: 700,
                margin: "6px 0 0",
                textAlign: "center",
              }}
            >
              👥 {friendsText(event.friendsGoing.map((f) => f.playerName))}
            </p>
          )}
        </article>

        {/* The running order */}
        {event.lineup.length > 0 && (
          <section
            aria-labelledby="event-lineup-title"
            style={{
              background: "rgba(10,10,30,0.85)",
              border: "1px solid rgba(168,85,247,0.25)",
              borderRadius: "1.25rem",
              padding: "1rem 1.25rem",
              marginBottom: 14,
            }}
          >
            <h2
              id="event-lineup-title"
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.1em",
                margin: "0 0 8px",
              }}
            >
              🎸 LINEUP
            </h2>
            <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {event.lineup.map((slot, index) => (
                <li
                  key={slot.id}
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 10,
                    padding: "6px 0",
                    borderTop: index ? "1px solid rgba(255,255,255,0.06)" : "none",
                  }}
                >
                  <span style={{ color: "#c4b5fd", fontWeight: 800, fontSize: "12px", width: 16 }}>
                    {index + 1}
                  </span>
                  <Link
                    href={`/artists/${slot.artist.id}`}
                    style={{
                      color: "white",
                      fontWeight: 700,
                      fontSize: "14px",
                      textDecoration: "none",
                      flex: 1,
                      minWidth: 0,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {slot.artist.name}
                  </Link>
                  {setText(slot) && (
                    <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "12px" }}>
                      {setText(slot)}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* The creator's own controls */}
        {event.canManageLineup && (
          <Link
            href={`/event/${event.id}/lineup`}
            style={{
              display: "block",
              marginBottom: 8,
              padding: "11px",
              background: "rgba(168,85,247,0.15)",
              border: "1px solid rgba(168,85,247,0.4)",
              borderRadius: 999,
              color: "#e9d5ff",
              fontWeight: 700,
              fontSize: "13px",
              textDecoration: "none",
              textAlign: "center",
            }}
          >
            🎸 Manage Lineup
          </Link>
        )}
        {canChange && (
          <div style={{ display: "flex", gap: 8 }}>
            <Link
              href={`/event/${event.id}/edit`}
              style={{
                flex: 1,
                padding: "11px",
                background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
                borderRadius: 999,
                color: "white",
                fontWeight: 700,
                fontSize: "13px",
                textDecoration: "none",
                textAlign: "center",
              }}
            >
              ✏️ Edit
            </Link>
            <button
              type="button"
              onClick={() => setCancelling(true)}
              style={{
                flex: 1,
                padding: "11px",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 999,
                color: "rgba(255,255,255,0.6)",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Cancel Show
            </button>
          </div>
        )}
        {canChange && (
          <button
            type="button"
            disabled={unpublishing || publishing}
            onClick={() =>
              event.status === "DRAFT"
                ? change(
                    () => publishEvent({ variables: { id } }),
                    "Published ✓ People going were told",
                  )
                : change(
                    () => unpublishEvent({ variables: { id } }),
                    "Unpublished. People going see it's on hold",
                  )
            }
            style={{
              marginTop: 10,
              width: "100%",
              padding: "11px",
              background:
                event.status === "DRAFT"
                  ? "linear-gradient(135deg,#22c55e,#16a34a)"
                  : "rgba(251,191,36,0.08)",
              border: event.status === "DRAFT" ? "none" : "1px solid rgba(251,191,36,0.3)",
              borderRadius: 999,
              color: event.status === "DRAFT" ? "white" : "#fde68a",
              fontWeight: 700,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            {event.status === "DRAFT" ? "📣 Publish Show" : "⏸️ Unpublish to Change"}
          </button>
        )}

        {/* Admins: put a show that was taken down back */}
        {meData?.me?.isAdmin && event.status === "HIDDEN" && (
          <button
            type="button"
            disabled={restoring}
            onClick={() => change(() => restoreEvent({ variables: { id } }), "Show put back ✓")}
            style={{
              marginTop: 10,
              width: "100%",
              padding: "11px",
              background: "rgba(34,197,94,0.1)",
              border: "1px solid rgba(34,197,94,0.35)",
              borderRadius: 999,
              color: "#86efac",
              fontWeight: 700,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            🛡️ Put Back
          </button>
        )}

        {/* Admins: take a show down */}
        {meData?.me?.isAdmin && event.status !== "HIDDEN" && (
          <>
            <button
              type="button"
              onClick={() => hideDialog.current?.showModal()}
              style={{
                marginTop: 10,
                width: "100%",
                padding: "11px",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.3)",
                borderRadius: 999,
                color: "#fca5a5",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              🛡️ Hide Event
            </button>
            <dialog ref={hideDialog} aria-labelledby="hide-event-title" className="bf-dialog">
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <h2
                  id="hide-event-title"
                  style={{
                    fontFamily: "Poppins,sans-serif",
                    fontWeight: 900,
                    color: "white",
                    fontSize: "1.2rem",
                    margin: 0,
                  }}
                >
                  Hide This Event?
                </h2>
                <p
                  style={{
                    color: "rgba(255,255,255,0.6)",
                    fontSize: "13px",
                    lineHeight: 1.6,
                    margin: 0,
                  }}
                >
                  It disappears for everyone except whoever created it.
                </p>
                <div
                  style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}
                >
                  <button
                    type="button"
                    onClick={() => hideDialog.current?.close()}
                    className="bf-button bf-button-outlined"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={hide}
                    disabled={hiding}
                    className="bf-button bf-button-danger"
                  >
                    Hide
                  </button>
                </div>
              </div>
            </dialog>
          </>
        )}
      </div>
    </>
  );
}
