"use client";

import { useApolloClient, useMutation } from "@apollo/client/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/client/components/PageHeader";
import { ADMIT_GUESTS, GUEST_LIST_QUERY } from "@/client/operations";
import { QRScanner } from "@/client/points/QRScanner";
import { soundBuy, soundError } from "@/client/sounds";
import { admit, type DoorResult, doorCount, findGuests, type Guest } from "@/lib/tickets";
import {
  clearQueue,
  loadGuestList,
  loadQueue,
  queueAdmit,
  saveDoorGuests,
  saveGuestList,
} from "./door-storage";

// Door mode: the host scans tickets at a pop-up or house show. It works from the guest list saved
// on this phone (so no signal is fine), says Welcome / Already used / Not on the list, lets them
// find a guest by name, and sends who came in once there's a connection. Each one let in counts
// as that guest's check-in.

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Toronto",
  });

const RESULT_STYLE: Record<DoorResult["kind"], [string, string]> = {
  welcome: ["#a6d9b9", "✅"],
  used: ["#f2b2a6", "❌"],
  unknown: ["#f2b2a6", "❌"],
  unreadable: ["#f2d184", "⚠️"],
};

function resultText(result: DoorResult): [string, string] {
  switch (result.kind) {
    case "welcome":
      return [`Welcome, ${result.name}!`, "They're in."];
    case "used":
      return ["Already used", `${result.name}'s ticket was scanned at ${time(result.at)}.`];
    case "unknown":
      return ["Not on the list", "This ticket isn't for this show. Search their name to check."];
    case "unreadable":
      return ["Can't read it", "Try again, or search their name."];
  }
}

export function DoorScreen({ eventId }: { eventId: string }) {
  const client = useApolloClient();
  const [admitGuests] = useMutation(ADMIT_GUESTS);
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<DoorResult | null>(null);
  const [query, setQuery] = useState("");
  const [online, setOnline] = useState(true);

  /** Sends the tickets let in while offline, and takes the server's list back. */
  const sync = useCallback(async () => {
    const queue = loadQueue(eventId);
    setWaiting(queue.length);
    if (!queue.length || !navigator.onLine) return;
    try {
      const { data } = await admitGuests({
        variables: { eventId, admits: queue.map((q) => ({ code: q.code, at: q.at })) },
      });
      clearQueue(eventId, queue);
      setWaiting(loadQueue(eventId).length);
      if (data) setGuests(saveGuestList(eventId, data.admitGuests));
    } catch {
      // Still offline (or the server is down): they stay queued.
    }
  }, [admitGuests, eventId]);

  // The saved list first (no signal needed), then the server's, then anything queued.
  useEffect(() => {
    const saved = loadGuestList(eventId);
    const restore = window.setTimeout(() => {
      if (saved) {
        setGuests(saved.guests);
        setSavedAt(saved.savedAt);
      }
      setOnline(navigator.onLine);
      setWaiting(loadQueue(eventId).length);
    });
    void client
      .query({ query: GUEST_LIST_QUERY, variables: { eventId }, fetchPolicy: "network-only" })
      .then(({ data }) => {
        if (!data) return;
        setGuests(saveGuestList(eventId, data.guestList));
        setSavedAt(new Date().toISOString());
        setProblem(null);
        void sync();
      })
      .catch((err: unknown) => {
        if (!saved) {
          setProblem(
            navigator.onLine
              ? err instanceof Error
                ? err.message
                : "Couldn't load the guest list"
              : "No signal, and the guest list isn't saved on this phone yet. Open the show page once with signal.",
          );
        }
      });
    const up = () => {
      setOnline(true);
      void sync();
    };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.clearTimeout(restore);
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, [client, eventId, sync]);

  /** A scanned or picked ticket: say what it is, and let them in if it's good. */
  const check = (text: string) => {
    if (!guests) return;
    const now = new Date().toISOString();
    const next = admit(guests, text, now);
    setResult(next.result);
    setScanning(false);
    if (next.result.kind === "welcome") {
      soundBuy();
      setGuests(next.guests);
      saveDoorGuests(eventId, next.guests);
      const code = next.guests.find((g, i) => g.usedAt === now && !guests[i]!.usedAt)?.code;
      if (code) queueAdmit(eventId, { code, at: now });
      void sync();
    } else {
      soundError();
    }
  };

  const shown = guests ? findGuests(guests, query) : [];

  return (
    <div style={{ padding: "0 0 6rem", maxWidth: 560, margin: "0 auto" }}>
      <PageHeader title="Door mode" />
      <div style={{ padding: "1rem" }}>
        <p style={{ margin: "0 0 4px", fontSize: "14px", fontWeight: 800, color: "#241c2b" }}>
          {guests ? doorCount(guests) : "Loading the guest list…"}
        </p>
        <p style={{ margin: "0 0 14px", fontSize: "12px", color: "#5d5163" }}>
          {online ? "🟢 Online" : "🔴 No signal: scans are saved and sent later"}
          {savedAt && ` · List saved on this phone at ${time(savedAt)}`}
          {waiting > 0 && ` · ${waiting} waiting to send`}
        </p>
        {problem && (
          <p role="alert" style={{ color: "#a83a2a", fontSize: "13px" }}>
            {problem}
          </p>
        )}

        {result && (
          <div
            role="status"
            style={{
              background: RESULT_STYLE[result.kind][0],
              border: "3px solid #241c2b",
              borderRadius: "1.25rem",
              padding: "1.25rem",
              textAlign: "center",
              marginBottom: 14,
            }}
          >
            <div aria-hidden style={{ fontSize: "3rem" }}>
              {RESULT_STYLE[result.kind][1]}
            </div>
            <h2 style={{ margin: "4px 0", fontSize: "1.4rem", color: "#241c2b" }}>
              {resultText(result)[0]}
            </h2>
            <p style={{ margin: 0, fontSize: "13px", color: "#241c2b" }}>{resultText(result)[1]}</p>
          </div>
        )}

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className="bf-button bf-button-primary"
            disabled={!guests}
            onClick={() => {
              setResult(null);
              setScanning(true);
            }}
            style={{ flex: 1 }}
          >
            📷 {result ? "Scan next" : "Scan a ticket"}
          </button>
          <button type="button" className="bf-button" onClick={() => window.print()}>
            🖨️ Print list
          </button>
        </div>

        <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#241c2b" }}>
          FIND A GUEST
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type their name"
            style={{
              display: "block",
              width: "100%",
              marginTop: 4,
              padding: "10px 12px",
              borderRadius: "0.75rem",
              border: "2px solid #241c2b",
              background: "#fbf4e3",
              boxSizing: "border-box",
            }}
          />
        </label>
        <ul style={{ listStyle: "none", padding: 0, margin: "10px 0 0" }}>
          {shown.map((g) => (
            <li
              key={g.code}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 0",
                borderBottom: "1px solid rgba(36,28,43,0.15)",
                fontSize: "14px",
                color: "#241c2b",
              }}
            >
              <span>{g.name}</span>
              {g.usedAt ? (
                <span style={{ fontSize: "12px", color: "#2f7048" }}>✓ In at {time(g.usedAt)}</span>
              ) : (
                <button type="button" className="bf-button" onClick={() => check(g.code)}>
                  Let in
                </button>
              )}
            </li>
          ))}
          {guests && shown.length === 0 && (
            <li style={{ fontSize: "13px", color: "#5d5163", padding: "8px 0" }}>
              {guests.length ? "Nobody by that name." : "Nobody's going yet."}
            </li>
          )}
        </ul>

        <p style={{ marginTop: 20, fontSize: "12px" }}>
          <Link href={`/event/${eventId}`} style={{ color: "#2f6584" }}>
            ← Back to the show
          </Link>
        </p>
      </div>

      {scanning && (
        <QRScanner
          onScan={check}
          onClose={() => setScanning(false)}
          busy={false}
          error={null}
          onRetry={() => setResult(null)}
        />
      )}
    </div>
  );
}
