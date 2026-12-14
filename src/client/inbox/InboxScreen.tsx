"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import {
  INBOX_QUERY,
  INBOX_UNREAD_QUERY,
  MANAGED_VENUES_QUERY,
  MARK_INBOX_READ,
  ME_QUERY,
  RESPOND_TO_FRIEND_REQUEST,
  RESPOND_TO_LINEUP_INVITE,
  RESPOND_TO_PLAY_REQUEST,
  RESPOND_TO_SHOW_REQUEST,
  RESPOND_VENUE_MANAGER_INVITE,
  REVIEW_LINEUP_REQUEST,
} from "@/client/operations";
import { priceText } from "@/client/events/shared";
import { SupportQueue } from "@/client/support/SupportQueue";
import { dayText } from "@/client/venues/form-ui";
import { showDay, showTime } from "@/lib/events";
import { noticeAge } from "@/lib/inbox";

// The Inbox: every request waiting for your answer (a show wanting your venue, a band invited to
// play or asking to join your show, a Request to Play at your venue, a friend request, running a
// venue; for admins, support requests too), then notices (a show
// you're going to changed, a request was answered). Opening it marks notices read.

const KIND_ICON: Record<string, string> = {
  EVENT_CHANGED: "🕒",
  EVENT_CANCELLED: "❌",
  EVENT_ON_HOLD: "⏸️",
  VENUE_MANAGER: "🏛️",
  BAND: "🎸",
  SHOW_REQUEST: "🎤",
  SHOW_ACCEPTED: "✅",
  SHOW_DECLINED: "🚫",
  LINEUP: "🎸",
  FOLLOWED_BAND: "⭐",
  SHOW_REMINDER: "⏰",
  SLOT_APPLICATION: "📋",
  ADMIN_REVIEW: "🛡️",
  ADMIN_CHANGE: "🛡️",
  VENUE_REVIEW: "🗺️",
  PLAY_REQUEST: "🎶",
  FRIEND: "👋",
  SUPPORT: "💬",
  ACCOUNT_DELETED: "👋",
  LEVEL_UP: "🎉",
};

/** One request: what it's asking, more detail, and Yes / No buttons. */
function RequestCard({
  title,
  detail,
  yes,
  no,
  label,
  busy,
  onAnswer,
}: {
  title: ReactNode;
  detail: ReactNode;
  yes: string;
  no: string;
  label: string;
  busy: boolean;
  onAnswer: (accept: boolean) => void;
}) {
  return (
    <div style={{ ...card, borderColor: "rgba(242,209,132,0.35)" }}>
      <p style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px", margin: "0 0 4px" }}>
        {title}
      </p>
      <p style={{ color: "#241c2b", fontSize: "12px", margin: "0 0 10px" }}>{detail}</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="bf-button bf-button-primary"
          disabled={busy}
          onClick={() => onAnswer(true)}
          aria-label={`${yes}: ${label}`}
        >
          {yes}
        </button>
        <button
          type="button"
          className="bf-button bf-button-outlined"
          disabled={busy}
          onClick={() => onAnswer(false)}
          aria-label={`${no}: ${label}`}
        >
          {no}
        </button>
      </div>
    </div>
  );
}

const whenText = (startsAt: string) => `${showDay(startsAt)} · ${showTime(startsAt)}`;

const card = {
  background: "rgba(251,244,227,0.9)",
  border: "2px solid #241c2b",
  borderRadius: "1.25rem",
  padding: "14px",
  marginBottom: 10,
} as const;

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2
      style={{
        color: "#5d5163",
        fontSize: "11px",
        fontWeight: 700,
        letterSpacing: "0.12em",
        margin: "4px 0 10px",
      }}
    >
      {children}
    </h2>
  );
}

export function InboxScreen() {
  const { data, loading } = useQuery(INBOX_QUERY, { fetchPolicy: "cache-and-network" });
  const [markRead] = useMutation(MARK_INBOX_READ, { refetchQueries: [INBOX_UNREAD_QUERY] });
  const [respond, { loading: answering }] = useMutation(RESPOND_VENUE_MANAGER_INVITE, {
    refetchQueries: [INBOX_QUERY, INBOX_UNREAD_QUERY, MANAGED_VENUES_QUERY],
  });
  const refetch = { refetchQueries: [INBOX_QUERY, INBOX_UNREAD_QUERY] };
  const [answerShow, { loading: a1 }] = useMutation(RESPOND_TO_SHOW_REQUEST, refetch);
  const [answerInvite, { loading: a2 }] = useMutation(RESPOND_TO_LINEUP_INVITE, refetch);
  const [answerJoin, { loading: a3 }] = useMutation(REVIEW_LINEUP_REQUEST, refetch);
  const [answerFriend, { loading: a4 }] = useMutation(RESPOND_TO_FRIEND_REQUEST, refetch);
  const [answerPlay, { loading: a5 }] = useMutation(RESPOND_TO_PLAY_REQUEST, refetch);
  const busy = answering || a1 || a2 || a3 || a4 || a5;
  const { data: meData } = useQuery(ME_QUERY);
  const { show, toast } = useToast();

  const notices = data?.notifications ?? [];
  const invites = data?.venueManagerInvites ?? [];
  const showRequests = data?.showRequests ?? [];
  const lineupInvites = data?.myLineupInvites ?? [];
  const joinRequests = data?.myLineupRequests ?? [];
  const friendRequests = data?.friendRequests ?? [];
  const playRequests = data?.myVenuePlayRequests ?? [];
  const requestCount =
    playRequests.length +
    invites.length +
    showRequests.length +
    lineupInvites.length +
    joinRequests.length +
    friendRequests.length;

  /** Sends an answer and says how it went. */
  const reply = async (run: () => Promise<unknown>, done: string) => {
    try {
      await run();
      show(done, "green");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };
  const hasUnread = notices.some((n) => !n.read);

  // Mark notices read once they've been shown (they stay highlighted until the next visit).
  const marked = useRef(false);
  useEffect(() => {
    if (!hasUnread || marked.current) return;
    marked.current = true;
    void markRead().catch(() => {
      marked.current = false;
    });
  }, [hasUnread, markRead]);

  const answer = async (id: string, accept: boolean, venue: string) => {
    try {
      await respond({ variables: { id, accept } });
      show(accept ? `You run ${venue} now` : "Request declined", accept ? "green" : "blue");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 640, margin: "0 auto" }}>
      {toast}
      <PageHeader title="Inbox" subtitle="Requests and updates" />
      <div style={{ padding: "1rem" }}>
        {loading && !data && (
          <div className="skeleton" style={{ height: 160, borderRadius: "1.25rem" }} />
        )}

        <SupportQueue isAdmin={meData?.me?.isAdmin ?? false} onToast={show} />

        {requestCount > 0 && (
          <section aria-label="Requests" style={{ marginBottom: 16 }}>
            <SectionTitle>REQUESTS ({requestCount})</SectionTitle>
            {showRequests.map((e) => (
              <RequestCard
                key={e.id}
                label={e.title}
                busy={busy}
                title={`🎤 ${e.title} at ${e.venue.name}?`}
                detail={
                  <>
                    {e.organiser?.playerName ?? "A player"} wants to put on this show:{" "}
                    {whenText(e.startsAt)}.{" "}
                    <Link href={`/event/${e.id}`} style={{ color: "#2f6584" }}>
                      See the show
                    </Link>
                  </>
                }
                yes="Say Yes"
                no="Say No"
                onAnswer={(accept) =>
                  reply(
                    () => answerShow({ variables: { id: e.id, accept } }),
                    accept ? `${e.title} is on` : "Show declined",
                  )
                }
              />
            ))}
            {lineupInvites.map((slot) => (
              <RequestCard
                key={slot.id}
                label={`${slot.artist.name} at ${slot.event.title}`}
                busy={busy}
                title={`Play ${slot.event.title}?`}
                detail={`${slot.artist.name} is invited to play at ${slot.event.venue.name}, ${whenText(slot.event.startsAt)}. Price: ${priceText(slot.event, "Free")}.`}
                yes="Accept"
                no="Decline"
                onAnswer={(accept) =>
                  reply(
                    () => answerInvite({ variables: { slotId: slot.id, accept } }),
                    accept ? "You're on the lineup" : "Invite declined",
                  )
                }
              />
            ))}
            {joinRequests.map((slot) => (
              <RequestCard
                key={slot.id}
                label={`${slot.artist.name} joining ${slot.event.title}`}
                busy={busy}
                title={`🎸 ${slot.artist.name} wants to play ${slot.event.title}`}
                detail={`They asked to join your lineup (${whenText(slot.event.startsAt)}).`}
                yes="Approve"
                no="Decline"
                onAnswer={(approve) =>
                  reply(
                    () => answerJoin({ variables: { slotId: slot.id, approve } }),
                    approve ? `${slot.artist.name} is on the lineup` : "Request declined",
                  )
                }
              />
            ))}
            {playRequests.map((r) => (
              <RequestCard
                key={r.id}
                label={`${r.artistName} at ${r.venue.name}`}
                busy={busy}
                title={`${r.artistName} wants to play ${r.venue.name}`}
                detail={
                  <>
                    {[
                      r.genre,
                      r.preferredDate ? `hoping for ${dayText(r.preferredDate)}` : null,
                      r.instagram,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    {r.message ? (
                      <span style={{ display: "block", marginTop: 4, whiteSpace: "pre-wrap" }}>
                        “{r.message}”
                      </span>
                    ) : null}{" "}
                    <Link href={`/venue/${r.venue.id}/dashboard`} style={{ color: "#2f6584" }}>
                      Venue dashboard
                    </Link>
                  </>
                }
                yes="Approve"
                no="Decline"
                onAnswer={(approve) =>
                  reply(
                    () => answerPlay({ variables: { id: r.id, approve } }),
                    approve ? `${r.artistName} will hear you said yes` : "Request declined",
                  )
                }
              />
            ))}
            {friendRequests.map((f) => (
              <RequestCard
                key={f.id}
                label={`friend request from ${f.from.playerName}`}
                busy={busy}
                title={`👋 ${f.from.playerName} wants to be friends`}
                detail={`Level ${f.from.level}. Friends see the shows each other are going to.`}
                yes="Accept"
                no="Decline"
                onAnswer={(accept) =>
                  reply(
                    () => answerFriend({ variables: { id: f.id, accept } }),
                    accept ? `You and ${f.from.playerName} are friends` : "Request declined",
                  )
                }
              />
            ))}
            {invites.map((invite) => (
              <div key={invite.id} style={{ ...card, borderColor: "rgba(242,209,132,0.35)" }}>
                <p
                  style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px", margin: "0 0 4px" }}
                >
                  Run {invite.venue.name}?
                </p>
                <p style={{ color: "#241c2b", fontSize: "12px", margin: "0 0 10px" }}>
                  BardFinder asked you to manage this venue: its shows, open slots and hours.
                  {invite.venue.address ? ` 📍 ${invite.venue.address}` : ""}
                </p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="bf-button bf-button-primary"
                    disabled={busy}
                    onClick={() => answer(invite.id, true, invite.venue.name)}
                    aria-label={`Accept running ${invite.venue.name}`}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="bf-button bf-button-outlined"
                    disabled={busy}
                    onClick={() => answer(invite.id, false, invite.venue.name)}
                    aria-label={`Decline running ${invite.venue.name}`}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {data && (
          <section aria-label="Updates">
            <SectionTitle>UPDATES</SectionTitle>
            {notices.length === 0 ? (
              <div style={{ ...card, textAlign: "center", padding: "28px 14px" }}>
                <p style={{ fontSize: "2rem", margin: "0 0 6px" }} aria-hidden>
                  📭
                </p>
                <p style={{ color: "#241c2b", fontSize: "13px", margin: 0 }}>
                  Nothing yet. Changes to shows you&apos;re going to show up here.
                </p>
              </div>
            ) : (
              notices.map((n) => {
                const body = (
                  <div
                    style={{
                      ...card,
                      display: "flex",
                      gap: 12,
                      borderColor: n.read ? "rgba(36,28,43,0.08)" : "rgba(156,198,230,0.4)",
                      background: n.read ? card.background : "rgba(156,198,230,0.06)",
                    }}
                  >
                    <span aria-hidden style={{ fontSize: "1.3rem", lineHeight: 1.2 }}>
                      {KIND_ICON[n.kind] ?? "🔔"}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p
                        style={{
                          color: "#241c2b",
                          fontWeight: 700,
                          fontSize: "13px",
                          margin: "0 0 2px",
                        }}
                      >
                        {!n.read && (
                          <span style={{ position: "absolute", left: -9999 }}>New: </span>
                        )}
                        {n.title}
                      </p>
                      <p
                        style={{
                          color: "#241c2b",
                          fontSize: "12px",
                          margin: "0 0 4px",
                          whiteSpace: "pre-line",
                        }}
                      >
                        {n.body}
                      </p>
                      <p style={{ color: "#5d5163", fontSize: "11px", margin: 0 }}>
                        {noticeAge(n.createdAt)}
                      </p>
                    </div>
                  </div>
                );
                return n.link ? (
                  <Link key={n.id} href={n.link} style={{ textDecoration: "none" }}>
                    {body}
                  </Link>
                ) : (
                  <div key={n.id}>{body}</div>
                );
              })
            )}
          </section>
        )}
      </div>
    </div>
  );
}
