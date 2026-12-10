"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { useToast } from "@/client/components/Toast";
import { MY_EVENTS_QUERY } from "@/client/operations";
import { useCheckIn } from "@/client/points/use-check-in";
import { showDate, showDay, showIsOn, showTime } from "@/lib/events";
import { torontoDay } from "@/lib/toronto-time";
import { CancelEventDialog } from "./CancelEventDialog";
import {
  artistPath,
  EventCardSkeleton,
  isTonight,
  RefreshingIndicator,
  usePullToRefresh,
  useRsvp,
  type ShowEvent,
} from "./shared";
import { GoingChips } from "./WhoIsGoing";

// My Events, ported from the old app: shows you're going to, the ones you created, and past
// shows, with "I'm Here — Scan QR to Check In" on the day of a show. My Shows has Edit and Cancel
// Show where the old app had Manage and Analytics (lineups and analytics come later).

type Tab = "going" | "managing" | "past";

const card: CSSProperties = {
  background: "rgba(10,10,30,0.85)",
  border: "1px solid rgba(34,211,238,0.12)",
  borderRadius: "1.25rem",
  padding: "1rem",
  marginBottom: 10,
};

const badge = (background: string, color = "white", border?: string): CSSProperties => ({
  background,
  border: border ? `1px solid ${border}` : undefined,
  borderRadius: 999,
  padding: "2px 8px",
  fontSize: "10px",
  fontWeight: 800,
  color,
  display: "inline-block",
  marginBottom: 4,
  marginRight: 4,
});

const CANCELLED_BADGE = badge("rgba(239,68,68,0.15)", "#fca5a5", "rgba(239,68,68,0.4)");
const ON_HOLD_BADGE = badge("rgba(251,191,36,0.12)", "#fde68a", "rgba(251,191,36,0.35)");

/** Whether a show is on right now (doors to end), when check-ins are open. */
const onNow = (e: { startsAt: string; doorsAt?: string | null; endsAt?: string | null }) =>
  showIsOn({
    startsAt: new Date(e.startsAt),
    doorsAt: e.doorsAt ? new Date(e.doorsAt) : null,
    endsAt: e.endsAt ? new Date(e.endsAt) : null,
  });

export function MyEventsScreen() {
  const router = useRouter();
  const { data, loading, refetch } = useQuery(MY_EVENTS_QUERY);
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const [tab, setTab] = useState<Tab>("going");
  const [cancelling, setCancelling] = useState<ShowEvent | null>(null);
  const checkIn = useCheckIn();
  const { refreshing, handlers } = usePullToRefresh(() => refetch());

  const today = torontoDay();
  const rsvpEvents = data?.myRsvpEvents ?? [];
  const upcomingRSVPs = rsvpEvents.filter((e) => showDate(e.startsAt) >= today);
  const pastRSVPs = rsvpEvents.filter((e) => showDate(e.startsAt) < today).reverse();
  const myEvents = data?.myCreatedEvents ?? [];

  const tabs: [Tab, string][] = [
    ["going", `✅ Going (${upcomingRSVPs.length})`],
    ["managing", `🎤 My Shows (${myEvents.length})`],
    ["past", `📅 Past (${pastRSVPs.length})`],
  ];

  return (
    <div
      className="page-enter"
      style={{ padding: "1rem 1rem 6rem", maxWidth: 700, margin: "0 auto" }}
      {...handlers}
    >
      {toast}
      {checkIn.ui}
      <CancelEventDialog
        event={cancelling}
        onClose={(cancelled) => {
          setCancelling(null);
          if (cancelled) show("Show cancelled", "blue");
        }}
      />

      {refreshing && <RefreshingIndicator />}

      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <h1
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "2rem",
            margin: "0 0 4px",
          }}
        >
          🎵 My Events
        </h1>
        <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "11px" }}>Pull down to refresh</p>
      </div>

      {/* Tabs */}
      <div role="tablist" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {tabs.map(([t, label]) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            style={{
              flex: 1,
              padding: "8px 4px",
              borderRadius: 999,
              fontWeight: 700,
              fontSize: "11px",
              border: "1px solid",
              cursor: "pointer",
              background:
                tab === t ? "linear-gradient(135deg,#22d3ee,#3b82f6)" : "rgba(10,10,30,0.6)",
              color: tab === t ? "white" : "rgba(255,255,255,0.5)",
              borderColor: tab === t ? "#22d3ee" : "rgba(255,255,255,0.1)",
            }}
          >
            {loading ? label.replace(/\(\d+\)/, "") : label}
          </button>
        ))}
      </div>

      {/* Going tab */}
      {tab === "going" &&
        (loading ? (
          Array.from({ length: 3 }).map((_, i) => <EventCardSkeleton key={i} />)
        ) : upcomingRSVPs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 2rem" }}>
            <div className="bf-bob" style={{ fontSize: "4rem", marginBottom: 12 }}>
              🎵
            </div>
            <p
              style={{
                color: "rgba(255,255,255,0.5)",
                fontWeight: 700,
                fontSize: "1rem",
                marginBottom: 6,
              }}
            >
              No upcoming shows
            </p>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: "13px", marginBottom: 20 }}>
              Tap &quot;I&apos;m Going&quot; on any show to save it here
            </p>
            <button
              type="button"
              onClick={() => router.push("/discover")}
              style={{
                background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
                border: "none",
                borderRadius: 999,
                padding: "11px 22px",
                color: "white",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Browse Shows →
            </button>
          </div>
        ) : (
          upcomingRSVPs.map((e) => {
            const tonight = isTonight(e, today);
            const cancelled = e.status === "CANCELLED";
            const onHold = e.status === "DRAFT";
            return (
              <div
                key={e.id}
                style={{
                  ...card,
                  border: `1px solid ${cancelled ? "rgba(239,68,68,0.25)" : tonight ? "rgba(251,191,36,0.3)" : "rgba(34,211,238,0.12)"}`,
                  boxShadow: tonight && !cancelled ? "0 4px 20px rgba(251,191,36,0.1)" : "none",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    {cancelled && <span style={CANCELLED_BADGE}>CANCELLED</span>}
                    {onHold && <span style={ON_HOLD_BADGE}>ON HOLD</span>}
                    {tonight && !cancelled && !onHold && (
                      <span style={badge("linear-gradient(135deg,#fbbf24,#f59e0b)")}>TONIGHT</span>
                    )}
                    <Link
                      href={artistPath(e.artistName)}
                      style={{ textDecoration: "none", display: "block" }}
                    >
                      <h3
                        style={{
                          fontFamily: "Poppins,sans-serif",
                          fontWeight: 800,
                          color: "white",
                          fontSize: "1rem",
                          margin: "0 0 3px",
                          textDecoration: cancelled ? "line-through" : undefined,
                        }}
                      >
                        {e.artistName}
                      </h3>
                    </Link>
                    <Link href={`/venue/${e.venue.id}`} style={{ textDecoration: "none" }}>
                      <p
                        style={{
                          color: "#22d3ee",
                          fontSize: "12px",
                          margin: "0 0 2px",
                          fontWeight: 600,
                        }}
                      >
                        {e.venue.name}
                      </p>
                    </Link>
                    <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
                      {showDay(e.startsAt, { comma: true })} · {showTime(e.startsAt)}
                    </p>
                    <GoingChips event={e} style={{ marginTop: 6 }} />
                  </div>
                  <div style={{ flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => toggleRsvp(e)}
                      aria-label={`Remove ${e.artistName}`}
                      style={{
                        background: "rgba(239,68,68,0.08)",
                        border: "1px solid rgba(239,68,68,0.2)",
                        borderRadius: 999,
                        padding: "4px 10px",
                        color: "#fca5a5",
                        fontWeight: 700,
                        fontSize: "11px",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* QR scan: only while the show is on */}
                {!cancelled && !onHold && onNow(e) && (
                  <button
                    type="button"
                    onClick={() => checkIn.startScan({ id: e.venue.id, name: e.venue.name })}
                    className="bf-qr-pulse"
                    style={{
                      width: "100%",
                      marginTop: 10,
                      padding: "11px",
                      background: "linear-gradient(135deg,#a855f7,#ec4899)",
                      border: "none",
                      borderRadius: 999,
                      color: "white",
                      fontWeight: 800,
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      boxShadow: "0 4px 20px rgba(168,85,247,0.4)",
                    }}
                  >
                    📷 I&apos;m Here — Scan QR to Check In
                  </button>
                )}
              </div>
            );
          })
        ))}

      {/* My Shows tab */}
      {tab === "managing" && (
        <>
          <button
            type="button"
            onClick={() => router.push("/create-event")}
            style={{
              width: "100%",
              padding: "13px",
              background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
              border: "none",
              borderRadius: 999,
              color: "white",
              fontWeight: 800,
              fontSize: "14px",
              cursor: "pointer",
              marginBottom: 14,
              fontFamily: "Poppins,sans-serif",
              boxShadow: "0 4px 16px rgba(34,211,238,0.3)",
            }}
          >
            + Create New Event
          </button>
          {loading ? (
            Array.from({ length: 2 }).map((_, i) => <EventCardSkeleton key={i} />)
          ) : myEvents.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem" }}>
              <div style={{ fontSize: "3rem", marginBottom: 12 }}>🎤</div>
              <p style={{ color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>No events yet</p>
              <p style={{ color: "rgba(255,255,255,0.25)", fontSize: "13px" }}>
                Create your first event above!
              </p>
            </div>
          ) : (
            myEvents.map((ev) => {
              const past = showDate(ev.startsAt) < today;
              const canChange =
                !past && ["ACTIVE", "PENDING", "DECLINED", "DRAFT"].includes(ev.status);
              return (
                <div key={ev.id} style={card}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 10,
                      marginBottom: canChange ? 10 : 0,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/event/${ev.id}`} style={{ textDecoration: "none" }}>
                        <h3
                          style={{
                            color: "white",
                            fontFamily: "Poppins,sans-serif",
                            fontWeight: 800,
                            margin: "0 0 3px",
                          }}
                        >
                          {ev.title}
                        </h3>
                      </Link>
                      <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: 0 }}>
                        {ev.venue.name} · {showDay(ev.startsAt, { comma: true })} ·{" "}
                        {showTime(ev.startsAt)}
                      </p>
                    </div>
                    <StatusPill event={ev} past={past} />
                  </div>
                  {canChange && (
                    <div style={{ display: "flex", gap: 8 }}>
                      <Link
                        href={`/event/${ev.id}/edit`}
                        style={{
                          flex: 1,
                          padding: "9px",
                          background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
                          border: "none",
                          borderRadius: 999,
                          color: "white",
                          fontWeight: 700,
                          fontSize: "12px",
                          textDecoration: "none",
                          textAlign: "center",
                        }}
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => setCancelling(ev)}
                        style={{
                          flex: 1,
                          padding: "9px",
                          background: "rgba(255,255,255,0.05)",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 999,
                          color: "rgba(255,255,255,0.6)",
                          fontWeight: 700,
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        Cancel Show
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </>
      )}

      {/* Past tab */}
      {tab === "past" &&
        (loading ? (
          <EventCardSkeleton />
        ) : pastRSVPs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "3rem" }}>
            <div style={{ fontSize: "3rem", marginBottom: 12 }}>📅</div>
            <p style={{ color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>No past shows yet</p>
          </div>
        ) : (
          pastRSVPs.map((e) => (
            <Link key={e.id} href={`/venue/${e.venue.id}`} style={{ textDecoration: "none" }}>
              <div style={{ ...card, opacity: 0.6 }}>
                <h3
                  style={{
                    color: "white",
                    fontFamily: "Poppins,sans-serif",
                    fontWeight: 800,
                    margin: "0 0 2px",
                    fontSize: "0.95rem",
                  }}
                >
                  {e.artistName}
                </h3>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: 0 }}>
                  {e.venue.name} · {showDay(e.startsAt, { comma: true })}
                  {e.status === "CANCELLED" ? " · Cancelled" : ""}
                </p>
              </div>
            </Link>
          ))
        ))}
    </div>
  );
}

/** Where one of your shows stands, when it isn't simply on. */
function StatusPill({ event, past }: { event: ShowEvent; past: boolean }) {
  const label =
    event.status === "CANCELLED"
      ? ["Cancelled", "pill-red"]
      : event.status === "HIDDEN"
        ? ["Taken Down", "pill-red"]
        : event.status === "PENDING"
          ? ["Waiting for Venue", "pill-gold"]
          : event.status === "DECLINED"
            ? ["Venue Said No", "pill-red"]
            : event.status === "DRAFT"
              ? ["Unpublished", "pill-gold"]
              : past
                ? ["Past", "pill-cyan"]
                : null;
  if (!label) return null;
  return (
    <span className={`pill ${label[1]}`} style={{ flexShrink: 0 }}>
      {label[0]}
    </span>
  );
}
