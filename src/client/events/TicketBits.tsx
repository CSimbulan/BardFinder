"use client";

import { useMutation } from "@apollo/client/react";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { EVENT_QUERY, GUEST_LIST_QUERY, JOIN_WAITLIST } from "@/client/operations";
import { useApolloClient } from "@apollo/client/react";
import { ticketQrText } from "@/lib/tickets";
import { saveGuestList } from "./door-storage";

// Free tickets on a pop-up or house show's page: the guest's ticket (a QR code, kept on the phone
// for no-signal doors), spots left and the waitlist, and for the host the way into Door mode
// (opening the page saves the guest list, in case the door has no signal).

type Show = {
  id: string;
  title: string;
  isGoing: boolean;
  canEdit: boolean;
  status: string;
  spotsLeft?: number | null;
  onWaitlist?: boolean;
  waitlistCount?: number;
  myTicket?: { code: string; usedAt?: string | null } | null;
};

type Say = (text: string, tone: "green" | "red" | "blue") => void;

const TICKETS_KEY = "bardfinder:tickets";

/** Keeps the ticket on this phone, so it shows at a door with no signal. */
function keepTicket(eventId: string, title: string, code: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(TICKETS_KEY) ?? "{}") as Record<string, unknown>;
    saved[eventId] = { title, code };
    localStorage.setItem(TICKETS_KEY, JSON.stringify(saved));
  } catch {
    // No storage: the ticket still shows while online.
  }
}

/** The guest's ticket: a QR code to show at the door. */
export function TicketCard({ event }: { event: Show }) {
  const [qr, setQr] = useState<string | null>(null);
  const code = event.myTicket?.code;
  useEffect(() => {
    if (!code) return;
    keepTicket(event.id, event.title, code);
    let live = true;
    void QRCode.toDataURL(ticketQrText(code), { margin: 1, width: 220 }).then((url) => {
      if (live) setQr(url);
    });
    return () => {
      live = false;
    };
  }, [code, event.id, event.title]);
  if (!event.myTicket) return null;
  return (
    <div
      style={{
        marginTop: 14,
        border: "2px solid #241c2b",
        borderRadius: "1rem",
        padding: 14,
        textAlign: "center",
        background: "#fbf4e3",
      }}
    >
      <strong style={{ display: "block", fontSize: "14px", color: "#241c2b" }}>
        🎟️ Your ticket
      </strong>
      {event.myTicket.usedAt ? (
        <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#2f7048", fontWeight: 700 }}>
          ✓ You&apos;re in. Enjoy the show!
        </p>
      ) : (
        <>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qr}
              alt="Your ticket's QR code"
              width={220}
              height={220}
              style={{ margin: "8px auto", display: "block", imageRendering: "pixelated" }}
            />
          )}
          <p style={{ margin: 0, fontSize: "12px", color: "#5d5163" }}>
            Show this at the door. It&apos;s saved on your phone, so it works with no signal.
          </p>
        </>
      )}
    </div>
  );
}

/** "12 spots left", or Full with the waitlist. */
export function Spots({ event, onMessage }: { event: Show; onMessage: Say }) {
  const [join, { loading }] = useMutation(JOIN_WAITLIST, {
    refetchQueries: [{ query: EVENT_QUERY, variables: { id: event.id } }],
  });
  if (event.spotsLeft === null || event.spotsLeft === undefined || event.status !== "ACTIVE") {
    return null;
  }
  const full = event.spotsLeft === 0;
  const toggle = async (on: boolean) => {
    try {
      await join({ variables: { eventId: event.id, join: on } });
      onMessage(
        on ? "You're on the waitlist. We'll tell you if a spot opens." : "Off the waitlist",
        "green",
      );
    } catch (err) {
      onMessage(errorMessage(err), "red");
    }
  };
  return (
    <div style={{ marginTop: 10, fontSize: "13px", color: "#241c2b" }}>
      {!full ? (
        <span>
          🎟️ <strong>{event.spotsLeft}</strong> {event.spotsLeft === 1 ? "spot" : "spots"} left ·
          free tickets
        </span>
      ) : event.isGoing ? (
        <span>🎟️ Full. You have a spot.</span>
      ) : event.onWaitlist ? (
        <span>
          ⏳ You&apos;re on the waitlist.{" "}
          <button
            type="button"
            className="bf-button bf-button-outlined"
            disabled={loading}
            onClick={() => toggle(false)}
          >
            Leave waitlist
          </button>
        </span>
      ) : (
        <span>
          🎟️ <strong>Full.</strong>{" "}
          <button
            type="button"
            className="bf-button"
            disabled={loading}
            onClick={() => toggle(true)}
          >
            Join the waitlist
          </button>
        </span>
      )}
      {event.canEdit && (event.waitlistCount ?? 0) > 0 && (
        <span style={{ display: "block", marginTop: 4, color: "#5d5163" }}>
          {event.waitlistCount} waiting for a spot
        </span>
      )}
    </div>
  );
}

/** The host's way into Door mode; opening the page also saves the guest list on this phone. */
export function DoorLink({ event, oneOff }: { event: Show; oneOff: boolean }) {
  const client = useApolloClient();
  const show = oneOff && event.canEdit && event.status === "ACTIVE";
  useEffect(() => {
    if (!show) return;
    void client
      .query({
        query: GUEST_LIST_QUERY,
        variables: { eventId: event.id },
        fetchPolicy: "network-only",
      })
      .then(({ data }) => {
        if (data) saveGuestList(event.id, data.guestList);
      })
      .catch(() => {});
  }, [client, event.id, show]);
  if (!show) return null;
  return (
    <Link
      href={`/event/${event.id}/door`}
      className="bf-button bf-button-primary"
      style={{ display: "inline-block", marginTop: 14, textDecoration: "none" }}
    >
      🚪 Door mode: scan tickets
    </Link>
  );
}
