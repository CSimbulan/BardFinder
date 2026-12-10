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
  RESPOND_VENUE_MANAGER_INVITE,
} from "@/client/operations";
import { noticeAge } from "@/lib/inbox";

// The Inbox: requests waiting for an answer (an admin asking you to run a venue), then notices
// (a show you're going to changed, a request was answered). Opening it marks notices read.

const KIND_ICON: Record<string, string> = {
  EVENT_CHANGED: "🕒",
  EVENT_CANCELLED: "❌",
  EVENT_ON_HOLD: "⏸️",
  VENUE_MANAGER: "🏛️",
  BAND: "🎸",
};

const card = {
  background: "rgba(10,10,30,0.9)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "1.25rem",
  padding: "14px",
  marginBottom: 10,
} as const;

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2
      style={{
        color: "rgba(255,255,255,0.45)",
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
  const { show, toast } = useToast();

  const notices = data?.notifications ?? [];
  const invites = data?.venueManagerInvites ?? [];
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
      <PageHeader title="📬 Inbox" subtitle="Requests and updates" />
      <div style={{ padding: "1rem" }}>
        {loading && !data && (
          <div className="skeleton" style={{ height: 160, borderRadius: "1.25rem" }} />
        )}

        {invites.length > 0 && (
          <section aria-label="Requests" style={{ marginBottom: 16 }}>
            <SectionTitle>REQUESTS ({invites.length})</SectionTitle>
            {invites.map((invite) => (
              <div key={invite.id} style={{ ...card, borderColor: "rgba(251,191,36,0.35)" }}>
                <p style={{ color: "white", fontWeight: 800, fontSize: "14px", margin: "0 0 4px" }}>
                  🏛️ Run {invite.venue.name}?
                </p>
                <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "12px", margin: "0 0 10px" }}>
                  BardFinder asked you to manage this venue: its shows, open slots and hours.
                  {invite.venue.address ? ` 📍 ${invite.venue.address}` : ""}
                </p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="bf-button bf-button-primary"
                    disabled={answering}
                    onClick={() => answer(invite.id, true, invite.venue.name)}
                    aria-label={`Accept running ${invite.venue.name}`}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="bf-button bf-button-outlined"
                    disabled={answering}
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
                <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", margin: 0 }}>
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
                      borderColor: n.read ? "rgba(255,255,255,0.08)" : "rgba(34,211,238,0.4)",
                      background: n.read ? card.background : "rgba(34,211,238,0.06)",
                    }}
                  >
                    <span aria-hidden style={{ fontSize: "1.3rem", lineHeight: 1.2 }}>
                      {KIND_ICON[n.kind] ?? "🔔"}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p
                        style={{
                          color: "white",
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
                          color: "rgba(255,255,255,0.65)",
                          fontSize: "12px",
                          margin: "0 0 4px",
                        }}
                      >
                        {n.body}
                      </p>
                      <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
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
