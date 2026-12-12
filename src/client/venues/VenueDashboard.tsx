"use client";

import { HandleBox } from "@/client/components/HandleBox";
import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import {
  ACCEPT_SLOT_APPLICATION,
  CLOSE_OPEN_SLOT,
  DECLINE_SLOT_APPLICATION,
  REOPEN_OPEN_SLOT,
  POST_OPEN_SLOT,
  RESPOND_TO_PLAY_REQUEST,
  SET_VENUE_HOURS,
  VENUE_DASHBOARD_QUERY,
} from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { genreLabel } from "@/lib/character";
import { EVENT_GENRES, GENRE_COLORS } from "@/lib/events";
import {
  closedWeek,
  hoursToRows,
  rowsToHours,
  WEEKDAY_NAMES,
  type DayRow,
} from "@/lib/opening-hours";
import { torontoDay } from "@/lib/toronto-time";
import { firstProblem, openSlotSchema, payText, REQUESTS_POLL_MS } from "@/lib/venue-forms";
import { dayText, ErrorNote, inputStyle } from "./form-ui";

// The venue dashboard, ported from the old app's: Requests to Play to approve or decline, the
// approved ones, open slots (post one, accept who applied, mark it filled or cancel it), and a new
// Hours tab. The old Venue Pro lock is gone: everything is free for now.

type Tab = "requests" | "approved" | "slots" | "hours";

const genreColor = (genre: string | null | undefined) => GENRE_COLORS[genre ?? ""] ?? "#9cc6e6";

const emptySlot = () => ({ title: "", date: "", pay: "", description: "", genres: [] as string[] });

function LinkButton({
  href,
  label,
  color,
  bg,
}: {
  href: string;
  label: string;
  color: string;
  bg: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      style={{
        flex: 1,
        padding: "8px",
        background: bg,
        border: `1px solid ${color}44`,
        borderRadius: "0.75rem",
        color,
        fontWeight: 700,
        fontSize: "12px",
        textDecoration: "none",
        textAlign: "center",
      }}
    >
      {label}
    </a>
  );
}

const instagramUrl = (handle: string) => `https://www.instagram.com/${handle.replace(/^@/, "")}`;

/** Asks before cancelling a slot: Keep Slot (blue outlined) or Cancel Slot (red). */
function CancelSlotDialog({
  venueId,
  slot,
  onClose,
}: {
  venueId: string;
  slot: { id: string; title: string } | null;
  onClose: (cancelled: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const done = useRef(false);
  const [close, { loading }] = useMutation(CLOSE_OPEN_SLOT, {
    refetchQueries: [{ query: VENUE_DASHBOARD_QUERY, variables: { id: venueId } }],
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (slot && !dialog.open) {
      done.current = false;
      setError(null);
      dialog.showModal();
    }
    if (!slot && dialog.open) dialog.close();
  }, [slot]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="cancel-slot-title"
      className="bf-dialog"
      onClose={() => onClose(done.current)}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h2
          id="cancel-slot-title"
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Cancel This Slot?
        </h2>
        <p style={{ color: "#241c2b", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
          {slot?.title} comes off the venue page and takes no more applications. Anyone still
          waiting hears it was cancelled. This can&apos;t be undone.
        </p>
        {error && (
          <p role="alert" style={{ color: "#a83a2a", fontSize: "13px", margin: 0 }}>
            {error}
          </p>
        )}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button
            type="button"
            className="bf-button bf-button-outlined"
            onClick={() => ref.current?.close()}
          >
            Keep Slot
          </button>
          <button
            type="button"
            className="bf-button bf-button-danger"
            disabled={loading}
            onClick={async () => {
              if (!slot) return;
              try {
                await close({ variables: { id: slot.id, filled: false } });
                done.current = true;
                ref.current?.close();
              } catch (err) {
                setError(errorMessage(err));
              }
            }}
          >
            Cancel Slot
          </button>
        </div>
      </div>
    </dialog>
  );
}

function HoursEditor({
  venueId,
  hours,
  override,
}: {
  venueId: string;
  hours: string | null;
  override: string | null;
}) {
  const [rows, setRows] = useState<DayRow[] | null>(null);
  const [setHours, { loading }] = useMutation(SET_VENUE_HOURS);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    let live = true;
    void hoursToRows(hours).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [hours]);

  const save = async (value: string | null, success: string) => {
    setMessage(null);
    try {
      await setHours({ variables: { venueId, hours: value } });
      setMessage({ text: success, ok: true });
    } catch (err) {
      setMessage({ text: errorMessage(err), ok: false });
      soundError();
    }
  };

  // Venues players added (ids `user-…`) have no OpenStreetMap hours to fall back on.
  const fromOsm = !venueId.startsWith("user-");
  if (!rows) return <div className="skeleton" style={{ height: 300, borderRadius: "1.25rem" }} />;
  const change = (i: number, patch: Partial<DayRow>) => {
    setMessage(null);
    setRows((r) => r && r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  };

  return (
    <div
      style={{
        background: "rgba(251,244,227,0.9)",
        border: "2px solid #241c2b",
        borderRadius: "1.25rem",
        padding: "14px",
      }}
    >
      <p
        style={{
          color: "#241c2b",
          fontSize: "12px",
          margin: "0 0 12px",
          lineHeight: 1.5,
        }}
      >
        {override
          ? "These hours show on the map and the venue page."
          : hours
            ? "These hours come from OpenStreetMap. Change them and save to show your own."
            : "No hours are listed yet. Tick the days you're open and save."}{" "}
        A closing time before the opening time means after midnight.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {rows.map((row, i) => (
          <div
            key={WEEKDAY_NAMES[i]}
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(96px,1fr) 2fr",
              gap: 8,
              alignItems: "center",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#241c2b",
                fontSize: "13px",
                fontWeight: 700,
              }}
            >
              <input
                type="checkbox"
                checked={row.open}
                onChange={(e) => change(i, { open: e.target.checked })}
                style={{ width: 18, height: 18, accentColor: "#9cc6e6" }}
              />
              {WEEKDAY_NAMES[i]}
            </label>
            {row.open ? (
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input
                  type="time"
                  aria-label={`${WEEKDAY_NAMES[i]} Opens`}
                  value={row.from}
                  onChange={(e) => change(i, { from: e.target.value })}
                  style={{ ...inputStyle, padding: "8px 10px" }}
                />
                <span style={{ color: "#5d5163" }}>–</span>
                <input
                  type="time"
                  aria-label={`${WEEKDAY_NAMES[i]} Closes`}
                  value={row.to}
                  onChange={(e) => change(i, { to: e.target.value })}
                  style={{ ...inputStyle, padding: "8px 10px" }}
                />
              </div>
            ) : (
              <span style={{ color: "#5d5163", fontSize: "13px" }}>Closed</span>
            )}
          </div>
        ))}
      </div>
      {message && (
        <p
          role="status"
          style={{
            color: message.ok ? "#2f7048" : "#a83a2a",
            fontSize: "12px",
            margin: "12px 0 0",
          }}
        >
          {message.text}
        </p>
      )}
      <div
        style={{
          display: "flex",
          gap: 10,
          justifyContent: "flex-end",
          flexWrap: "wrap",
          marginTop: 14,
        }}
      >
        {override && (
          <button
            type="button"
            className="bf-button bf-button-outlined"
            disabled={loading}
            onClick={() => {
              setRows(closedWeek());
              void save(null, fromOsm ? "Showing OpenStreetMap's hours again." : "Hours cleared.");
            }}
          >
            {fromOsm ? "Use OpenStreetMap Hours" : "Clear Hours"}
          </button>
        )}
        <button
          type="button"
          className="bf-button bf-button-primary"
          disabled={loading}
          onClick={() => {
            const value = rowsToHours(rows);
            if (!value) {
              setMessage({
                text: "Tick at least one day you're open.",
                ok: false,
              });
              return;
            }
            void save(value, "Hours saved ✓");
          }}
        >
          Save Hours
        </button>
      </div>
    </div>
  );
}

export function VenueDashboard({ id }: { id: string }) {
  // Bands send requests at any time: fetch fresh on every visit, then every 30 s while in view.
  const { data, loading } = useQuery(VENUE_DASHBOARD_QUERY, {
    variables: { id },
    fetchPolicy: "cache-and-network",
    pollInterval: REQUESTS_POLL_MS,
    skipPollAttempt: () => document.hidden,
  });
  const [respond] = useMutation(RESPOND_TO_PLAY_REQUEST);
  const [postSlot, { loading: posting }] = useMutation(POST_OPEN_SLOT, {
    refetchQueries: [{ query: VENUE_DASHBOARD_QUERY, variables: { id } }],
  });
  const [markFilled] = useMutation(CLOSE_OPEN_SLOT, {
    refetchQueries: [{ query: VENUE_DASHBOARD_QUERY, variables: { id } }],
  });
  const [reopen] = useMutation(REOPEN_OPEN_SLOT, {
    refetchQueries: [{ query: VENUE_DASHBOARD_QUERY, variables: { id } }],
  });
  const [acceptApplication, { loading: accepting }] = useMutation(ACCEPT_SLOT_APPLICATION, {
    refetchQueries: [{ query: VENUE_DASHBOARD_QUERY, variables: { id } }],
  });
  const [declineApplication, { loading: declining }] = useMutation(DECLINE_SLOT_APPLICATION, {
    refetchQueries: [{ query: VENUE_DASHBOARD_QUERY, variables: { id } }],
  });
  const { show, toast } = useToast();
  const [tab, setTab] = useState<Tab>("requests");
  const [showNewSlot, setShowNewSlot] = useState(false);
  const [newSlot, setNewSlot] = useState(emptySlot);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [openApplicants, setOpenApplicants] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<{ id: string; title: string } | null>(null);
  const venue = data?.venue;

  if (!venue) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
        }}
      >
        {loading ? (
          <div
            style={{
              width: 40,
              height: 40,
              border: "4px solid rgba(156,198,230,0.3)",
              borderTop: "4px solid #9cc6e6",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
            }}
          />
        ) : (
          <p style={{ color: "#5d5163" }}>You don&apos;t have access to this venue dashboard.</p>
        )}
      </div>
    );
  }

  const pending = venue.playRequests.filter((r) => r.status === "PENDING");
  const approved = venue.playRequests.filter((r) => r.status === "APPROVED");
  const openSlots = venue.managedSlots.filter((s) => s.status === "OPEN");

  const answer = async (requestId: string, approve: boolean, name: string) => {
    try {
      await respond({ variables: { id: requestId, approve } });
      if (approve) soundBuy();
      show(approve ? `✓ ${name} approved!` : "Request declined", approve ? "green" : "red");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const post = async () => {
    const problem = firstProblem(openSlotSchema(), newSlot);
    if (problem) {
      setSlotError(problem);
      soundError();
      return;
    }
    setSlotError(null);
    try {
      await postSlot({ variables: { venueId: id, input: newSlot } });
      show("Open slot posted!", "green");
      setShowNewSlot(false);
      setNewSlot(emptySlot());
    } catch (err) {
      setSlotError(errorMessage(err));
      soundError();
    }
  };

  const tabs: [Tab, string][] = [
    ["requests", `Requests (${pending.length})`],
    ["approved", `Approved (${approved.length})`],
    ["slots", "Open Slots"],
    ["hours", "Hours"],
  ];

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      {toast}
      <PageHeader title={venue.name} subtitle="Venue Manager" />
      <div style={{ padding: "1rem" }}>
        <div style={{ marginBottom: 14 }}>
          <HandleBox
            kind="VENUE"
            id={venue.id}
            current={venue.handle}
            intro="Pick a short link for your venue. Put it in your bio and on posters; it opens your page here."
          />
        </div>
        {/* Stats row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,1fr)",
            gap: 10,
            marginBottom: 14,
          }}
        >
          {[
            { label: "REQUESTS", value: pending.length, color: "#2f6584", icon: "🎸" },
            { label: "APPROVED", value: approved.length, color: "#2f7048", icon: "✅" },
            { label: "OPEN SLOTS", value: openSlots.length, color: "#8a6410", icon: "📋" },
          ].map((s) => (
            <div
              key={s.label}
              style={{
                background: `${s.color}10`,
                border: `1px solid ${s.color}30`,
                borderRadius: "1rem",
                padding: "12px",
                textAlign: "center",
              }}
            >
              <div aria-hidden style={{ fontSize: "1.2rem", marginBottom: 4 }}>
                {s.icon}
              </div>
              <p
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 900,
                  color: "#241c2b",
                  fontSize: "1.3rem",
                  margin: "0 0 2px",
                }}
              >
                {s.value}
              </p>
              <p
                style={{
                  color: "#5d5163",
                  fontSize: "9px",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  margin: 0,
                }}
              >
                {s.label}
              </p>
            </div>
          ))}
        </div>

        <Link
          href={`/venue/${id}`}
          style={{
            display: "block",
            color: "#2f6584",
            fontSize: "12px",
            fontWeight: 700,
            marginBottom: 14,
            textDecoration: "none",
          }}
        >
          View venue page →
        </Link>

        {/* Tabs */}
        <div
          role="tablist"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2,1fr)",
            gap: 8,
            marginBottom: 14,
          }}
        >
          {tabs.map(([t, label]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              style={{
                padding: "9px 6px",
                borderRadius: 999,
                fontWeight: 700,
                fontSize: "12px",
                border: "1px solid",
                cursor: "pointer",
                background: tab === t ? "#9cc6e6" : "rgba(251,244,227,0.6)",
                color: tab === t ? "#241c2b" : "#241c2b",
                borderColor: tab === t ? "#9cc6e6" : "rgba(36,28,43,0.1)",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Requests */}
        {tab === "requests" && (
          <div>
            {pending.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "2rem",
                  color: "#5d5163",
                  fontSize: "13px",
                }}
              >
                <div aria-hidden style={{ fontSize: "2.5rem", marginBottom: 10, opacity: 0.4 }}>
                  🎸
                </div>
                No pending requests yet
              </div>
            ) : (
              pending.map((req) => (
                <div
                  key={req.id}
                  style={{
                    background: "rgba(251,244,227,0.9)",
                    border: "2px solid #241c2b",
                    borderRadius: "1.25rem",
                    padding: "14px",
                    marginBottom: 10,
                  }}
                >
                  <p
                    style={{
                      fontFamily: "'Space Mono', monospace",
                      fontWeight: 800,
                      color: "#241c2b",
                      fontSize: "15px",
                      margin: "0 0 3px",
                    }}
                  >
                    {req.artistName}
                  </p>
                  <p style={{ color: "#241c2b", fontSize: "12px", margin: "0 0 6px" }}>
                    {req.preferredDate ? `Would like ${dayText(req.preferredDate)}` : "Any night"}
                    {req.playerName ? ` · from ${req.playerName}` : ""}
                  </p>
                  {req.genre && (
                    <span
                      style={{
                        display: "inline-block",
                        background: `${genreColor(req.genre)}20`,
                        border: `1px solid ${genreColor(req.genre)}40`,
                        borderRadius: 999,
                        padding: "2px 8px",
                        color: genreColor(req.genre),
                        fontSize: "10px",
                        fontWeight: 700,
                        marginBottom: 8,
                      }}
                    >
                      {req.genre === "other" ? "Other" : genreLabel(req.genre)}
                    </span>
                  )}
                  {req.message && (
                    <p
                      style={{
                        color: "#241c2b",
                        fontSize: "12px",
                        fontStyle: "italic",
                        margin: "0 0 10px",
                        lineHeight: 1.5,
                      }}
                    >
                      &ldquo;{req.message}&rdquo;
                    </p>
                  )}
                  {(req.spotifyUrl || req.instagram) && (
                    <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                      {req.spotifyUrl && (
                        <LinkButton
                          href={req.spotifyUrl}
                          label="Spotify"
                          color="#1ed760"
                          bg="rgba(30,215,96,0.1)"
                        />
                      )}
                      {req.instagram && (
                        <LinkButton
                          href={instagramUrl(req.instagram)}
                          label={`📸 ${req.instagram}`}
                          color="#a8436b"
                          bg="rgba(225,48,108,0.1)"
                        />
                      )}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => answer(req.id, true, req.artistName)}
                      style={{
                        flex: 2,
                        padding: "9px",
                        background: "#a6d9b9",
                        border: "none",
                        borderRadius: "0.75rem",
                        color: "#241c2b",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      ✓ Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => answer(req.id, false, req.artistName)}
                      style={{
                        flex: 1,
                        padding: "9px",
                        background: "rgba(242,178,166,0.1)",
                        border: "2px solid #241c2b",
                        borderRadius: "0.75rem",
                        color: "#a83a2a",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Approved */}
        {tab === "approved" && (
          <div>
            {approved.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "2rem",
                  color: "#5d5163",
                  fontSize: "13px",
                }}
              >
                <div aria-hidden style={{ fontSize: "2.5rem", marginBottom: 10, opacity: 0.4 }}>
                  ✅
                </div>
                No approved shows yet
              </div>
            ) : (
              approved.map((req) => (
                <div
                  key={req.id}
                  style={{
                    background: "rgba(166,217,185,0.06)",
                    border: "2px solid #241c2b",
                    borderRadius: "1.25rem",
                    padding: "14px",
                    marginBottom: 10,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontFamily: "'Space Mono', monospace",
                        fontWeight: 800,
                        color: "#241c2b",
                        fontSize: "14px",
                        margin: "0 0 2px",
                      }}
                    >
                      {req.artistName}
                    </p>
                    <p style={{ color: "#241c2b", fontSize: "12px", margin: 0 }}>
                      {req.preferredDate ? dayText(req.preferredDate) : "Any night"}
                      {req.instagram ? ` · ${req.instagram}` : ""}
                    </p>
                  </div>
                  <span
                    style={{
                      background: "rgba(166,217,185,0.15)",
                      border: "2px solid #241c2b",
                      borderRadius: 999,
                      padding: "3px 10px",
                      color: "#2f7048",
                      fontSize: "10px",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    ✓ APPROVED
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Open slots */}
        {tab === "slots" && (
          <div>
            <button
              type="button"
              onClick={() => setShowNewSlot(!showNewSlot)}
              aria-expanded={showNewSlot}
              style={{
                width: "100%",
                padding: "13px",
                background: "#efb187",
                border: "none",
                borderRadius: "1rem",
                color: "#241c2b",
                fontWeight: 800,
                fontSize: "14px",
                cursor: "pointer",
                marginBottom: 14,
              }}
            >
              + Post Open Slot
            </button>
            {showNewSlot && (
              <div
                style={{
                  background: "rgba(251,244,227,0.9)",
                  border: "2px solid #241c2b",
                  borderRadius: "1.25rem",
                  padding: "14px",
                  marginBottom: 14,
                }}
              >
                {slotError && <ErrorNote>{slotError}</ErrorNote>}
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}
                >
                  <input
                    aria-label="Slot Title"
                    style={inputStyle}
                    maxLength={80}
                    placeholder="e.g. Opening Act Wanted — Friday Night"
                    value={newSlot.title}
                    onChange={(e) => setNewSlot({ ...newSlot, title: e.target.value })}
                  />
                  <input
                    aria-label="Slot Date"
                    type="date"
                    min={torontoDay()}
                    style={inputStyle}
                    value={newSlot.date}
                    onChange={(e) => setNewSlot({ ...newSlot, date: e.target.value })}
                  />
                  <div style={{ position: "relative" }}>
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        left: 12,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "#241c2b",
                        fontWeight: 700,
                        pointerEvents: "none",
                      }}
                    >
                      $
                    </span>
                    <input
                      aria-label="Pay"
                      style={{ ...inputStyle, paddingLeft: 26 }}
                      maxLength={60}
                      placeholder="Pay (e.g. 150, door split, free)"
                      value={newSlot.pay}
                      onChange={(e) => setNewSlot({ ...newSlot, pay: e.target.value })}
                    />
                  </div>
                  <textarea
                    aria-label="Slot Details"
                    style={{ ...inputStyle, resize: "none", height: 70 }}
                    maxLength={500}
                    placeholder="Any details about the gig..."
                    value={newSlot.description}
                    onChange={(e) => setNewSlot({ ...newSlot, description: e.target.value })}
                  />
                  <div
                    style={{ display: "flex", flexWrap: "wrap", gap: 6 }}
                    aria-label="Genres (up to 3)"
                  >
                    {EVENT_GENRES.map((g) => {
                      const on = newSlot.genres.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setNewSlot({
                              ...newSlot,
                              genres: on
                                ? newSlot.genres.filter((x) => x !== g)
                                : [...newSlot.genres, g].slice(-3),
                            })
                          }
                          style={{
                            padding: "4px 10px",
                            borderRadius: 999,
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                            border: `1px solid ${on ? genreColor(g) : "rgba(36,28,43,0.12)"}`,
                            background: on ? `${genreColor(g)}25` : "transparent",
                            color: on ? "#241c2b" : "#241c2b",
                          }}
                        >
                          {genreLabel(g)}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={post}
                  disabled={posting}
                  className="bf-button bf-button-primary"
                  style={{ width: "100%" }}
                >
                  {posting ? "Posting..." : "Post Slot"}
                </button>
              </div>
            )}
            {venue.managedSlots.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  padding: "1.5rem",
                  color: "#5d5163",
                  fontSize: "13px",
                }}
              >
                No open slots posted yet
              </div>
            )}
            {venue.managedSlots.map((slot) => (
              <div
                key={slot.id}
                style={{
                  background: "rgba(251,244,227,0.9)",
                  border: `1px solid ${slot.status === "FILLED" ? "rgba(166,217,185,0.25)" : "rgba(36,28,43,0.08)"}`,
                  borderRadius: "1.25rem",
                  padding: "14px",
                  marginBottom: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <p
                    style={{
                      fontFamily: "'Space Mono', monospace",
                      fontWeight: 800,
                      color: "#241c2b",
                      fontSize: "14px",
                      margin: "0 0 4px",
                    }}
                  >
                    {slot.title}
                  </p>
                  {slot.status === "FILLED" && (
                    <span
                      style={{
                        color: "#2f7048",
                        fontSize: "10px",
                        fontWeight: 800,
                        whiteSpace: "nowrap",
                      }}
                    >
                      ✓ FILLED
                    </span>
                  )}
                </div>
                <p style={{ color: "#241c2b", fontSize: "12px", margin: "0 0 6px" }}>
                  {dayText(slot.date)}
                  {slot.pay ? ` · ${payText(slot.pay)}` : ""}
                  {slot.genres.length ? ` · ${slot.genres.map(genreLabel).join(", ")}` : ""}
                </p>
                {slot.description && (
                  <p
                    style={{
                      color: "#241c2b",
                      fontSize: "12px",
                      margin: "0 0 8px",
                      lineHeight: 1.5,
                    }}
                  >
                    {slot.description}
                  </p>
                )}
                <button
                  type="button"
                  aria-expanded={openApplicants === slot.id}
                  onClick={() => setOpenApplicants(openApplicants === slot.id ? null : slot.id)}
                  disabled={slot.applications.length === 0}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: slot.applications.length ? "#2f6584" : "#5d5163",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: slot.applications.length ? "pointer" : "default",
                  }}
                >
                  {slot.applications.length} applicant{slot.applications.length === 1 ? "" : "s"}
                  {slot.applications.length ? (openApplicants === slot.id ? " ▲" : " ▼") : ""}
                </button>
                {openApplicants === slot.id && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                    {slot.applications.map((a) => (
                      <div
                        key={a.id}
                        style={{
                          background: "#fbf4e3",
                          borderRadius: "0.75rem",
                          padding: "10px 12px",
                        }}
                      >
                        <p
                          style={{
                            color: "#241c2b",
                            fontWeight: 700,
                            fontSize: "13px",
                            margin: "0 0 2px",
                          }}
                        >
                          {a.artistName}
                          {a.playerName && (
                            <span style={{ color: "#5d5163", fontWeight: 400 }}>
                              {" "}
                              · from {a.playerName}
                            </span>
                          )}
                          {a.status === "ACCEPTED" && (
                            <span style={{ color: "#2f7048", fontSize: "11px", fontWeight: 800 }}>
                              {" "}
                              ✓ Booked
                            </span>
                          )}
                          {a.status === "DECLINED" && (
                            <span style={{ color: "#5d5163", fontSize: "11px", fontWeight: 400 }}>
                              {" "}
                              · declined
                            </span>
                          )}
                        </p>
                        {a.message && (
                          <p
                            style={{
                              color: "#241c2b",
                              fontSize: "12px",
                              fontStyle: "italic",
                              margin: "0 0 8px",
                            }}
                          >
                            &ldquo;{a.message}&rdquo;
                          </p>
                        )}
                        {(a.spotifyUrl || a.instagram) && (
                          <div style={{ display: "flex", gap: 8 }}>
                            {a.spotifyUrl && (
                              <LinkButton
                                href={a.spotifyUrl}
                                label="Spotify"
                                color="#1ed760"
                                bg="rgba(30,215,96,0.1)"
                              />
                            )}
                            {a.instagram && (
                              <LinkButton
                                href={instagramUrl(a.instagram)}
                                label={`📸 ${a.instagram}`}
                                color="#a8436b"
                                bg="rgba(225,48,108,0.1)"
                              />
                            )}
                          </div>
                        )}
                        {slot.status === "OPEN" && a.status !== "ACCEPTED" && (
                          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                            <button
                              type="button"
                              disabled={accepting || declining}
                              aria-label={`Accept ${a.artistName} for ${slot.title}`}
                              onClick={async () => {
                                try {
                                  await acceptApplication({ variables: { id: a.id } });
                                  soundBuy();
                                  show(`✓ ${a.artistName} is booked!`, "green");
                                } catch (err) {
                                  show(errorMessage(err), "red");
                                }
                              }}
                              className="bf-button bf-button-primary"
                              style={{ flex: 2, fontSize: "12px", padding: "8px" }}
                            >
                              Accept
                            </button>
                            {a.status === "PENDING" && (
                              <button
                                type="button"
                                disabled={accepting || declining}
                                aria-label={`Decline ${a.artistName} for ${slot.title}`}
                                onClick={async () => {
                                  try {
                                    await declineApplication({ variables: { id: a.id } });
                                    show(`${a.artistName} declined`, "red");
                                  } catch (err) {
                                    show(errorMessage(err), "red");
                                  }
                                }}
                                className="bf-button bf-button-outlined"
                                style={{ flex: 1, fontSize: "12px", padding: "8px" }}
                              >
                                Decline
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {slot.status === "FILLED" && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await reopen({ variables: { id: slot.id } });
                        show("Slot reopened", "green");
                      } catch (err) {
                        show(errorMessage(err), "red");
                      }
                    }}
                    className="bf-button bf-button-outlined"
                    style={{ width: "100%", fontSize: "12px", padding: "8px", marginTop: 12 }}
                  >
                    Reopen Slot
                  </button>
                )}
                {slot.status === "OPEN" && (
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await markFilled({ variables: { id: slot.id, filled: true } });
                          show("Marked as filled", "green");
                        } catch (err) {
                          show(errorMessage(err), "red");
                        }
                      }}
                      className="bf-button bf-button-primary"
                      style={{ flex: 1, fontSize: "12px", padding: "8px" }}
                    >
                      Mark Filled
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelling({ id: slot.id, title: slot.title })}
                      className="bf-button bf-button-outlined"
                      style={{ flex: 1, fontSize: "12px", padding: "8px" }}
                    >
                      Cancel Slot
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "hours" && (
          <HoursEditor
            venueId={id}
            hours={venue.hours ?? null}
            override={venue.hoursOverride ?? null}
          />
        )}
      </div>
      <CancelSlotDialog
        venueId={id}
        slot={cancelling}
        onClose={(cancelled) => {
          setCancelling(null);
          if (cancelled) show("Slot cancelled", "red");
        }}
      />
    </div>
  );
}
