"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { AdminHosting } from "./AdminHosting";
import { claimRoleLabel } from "@/lib/venue-forms";
import { ageText, isOneOff, rainText } from "@/lib/one-offs";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { forgetEventLists } from "@/client/events/shared";
import {
  ADMIN_QUERY,
  APPROVE_EVENT,
  BUSKER_PINS_QUERY,
  ADMIN_HIDDEN_EVENTS_QUERY,
  HIDDEN_ARTISTS_QUERY,
  RESTORE_EVENT,
  SET_ARTIST_HIDDEN,
  END_BUSKER_PIN,
  HIDE_EVENT,
  REVIEW_VENUE_CLAIM,
  REVIEW_VENUE_SUBMISSION,
  SET_VENUE_HIDDEN,
} from "@/client/operations";
import { timeLeft } from "@/lib/buskers";
import { showDay, showTime } from "@/lib/events";
import { ADD_VENUE_TYPES, REQUESTS_POLL_MS } from "@/lib/venue-forms";
import { typeLabel, venueIcon } from "@/lib/venues";
import { AdminDashboard } from "@/client/admin/AdminDashboard";
import { AdminSearch } from "@/client/admin/AdminSearch";
import { OpenFlags } from "@/client/admin/OpenFlags";
import { AdminOwners } from "./AdminOwners";
import { AdminRemovals } from "./AdminRemovals";
import { dayText, inputStyle } from "./form-ui";

// The admin page: new venues to approve, venue claims, players' shows (waiting ones to approve,
// recent ones to hide), who runs each venue, venues left by managers who deleted their account,
// and hidden venues to put back. Admins only (the route checks).

type Tab = "venues" | "claims" | "shows" | "hosting" | "owners" | "removals" | "hidden" | "buskers";

const TABS: readonly Tab[] = [
  "venues",
  "claims",
  "shows",
  "hosting",
  "owners",
  "removals",
  "hidden",
  "buskers",
];

const card = {
  background: "rgba(251,244,227,0.9)",
  border: "2px solid #241c2b",
  borderRadius: "1.25rem",
  padding: "14px",
  marginBottom: 10,
} as const;

const small = {
  color: "#241c2b",
  fontSize: "12px",
  margin: "0 0 4px",
  lineHeight: 1.5,
} as const;

const typeName = (type: string) =>
  ADD_VENUE_TYPES.find((t) => t.value === type)?.label ?? `${venueIcon(type)} ${typeLabel(type)}`;

const when = (iso: string) => showDay(iso, { comma: true });

function Empty({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "2rem",
        color: "#5d5163",
        fontSize: "13px",
      }}
    >
      <div aria-hidden style={{ fontSize: "2.5rem", marginBottom: 10, opacity: 0.4 }}>
        {icon}
      </div>
      {children}
    </div>
  );
}

/** Asks for an optional note before rejecting: Cancel (blue outlined) or Reject (red). */
function RejectDialog({
  target,
  onReject,
  onClose,
}: {
  target: { what: string; name: string } | null;
  onReject: (note: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (target && !dialog.open) {
      setNote("");
      setError(null);
      dialog.showModal();
    }
    if (!target && dialog.open) dialog.close();
  }, [target]);

  return (
    <dialog ref={ref} aria-labelledby="reject-title" className="bf-dialog" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2
          id="reject-title"
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Reject This {target?.what}?
        </h2>
        <p style={{ color: "#241c2b", fontSize: "13px", margin: 0 }}>{target?.name}</p>
        <label
          htmlFor="reject-note"
          style={{
            color: "#241c2b",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.1em",
          }}
        >
          NOTE TO THEM (optional)
        </label>
        <textarea
          id="reject-note"
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. We couldn't find this venue at that address"
          style={{ ...inputStyle, minHeight: 70, resize: "vertical" }}
        />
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
            Cancel
          </button>
          <button
            type="button"
            className="bf-button bf-button-danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const problem = await onReject(note);
              setBusy(false);
              if (problem) setError(problem);
              else ref.current?.close();
            }}
          >
            Reject
          </button>
        </div>
      </div>
    </dialog>
  );
}

const button = (bg: string, color = "#241c2b", border = "none") =>
  ({
    flex: 1,
    padding: "9px",
    background: bg,
    border,
    borderRadius: "0.75rem",
    color,
    fontWeight: 700,
    fontSize: "12px",
    cursor: "pointer",
  }) as const;

export function AdminScreen({ initialTab }: { initialTab?: string }) {
  // New submissions and claims show up within 30 s while the page is in view.
  const { data, loading } = useQuery(ADMIN_QUERY, {
    fetchPolicy: "cache-and-network",
    pollInterval: REQUESTS_POLL_MS,
    skipPollAttempt: () => document.hidden,
  });
  const refetch = { refetchQueries: [ADMIN_QUERY] };
  const [reviewSubmission] = useMutation(REVIEW_VENUE_SUBMISSION, refetch);
  const [reviewClaim] = useMutation(REVIEW_VENUE_CLAIM, refetch);
  const [approveEvent] = useMutation(APPROVE_EVENT, {
    ...refetch,
    update: (cache) => forgetEventLists(cache),
  });
  const [hideEvent] = useMutation(HIDE_EVENT, {
    refetchQueries: [ADMIN_QUERY, ADMIN_HIDDEN_EVENTS_QUERY],
    update: (cache) => forgetEventLists(cache),
  });
  const [setHidden] = useMutation(SET_VENUE_HIDDEN, refetch);
  const { data: buskerData } = useQuery(BUSKER_PINS_QUERY, { fetchPolicy: "cache-and-network" });
  const [endPin] = useMutation(END_BUSKER_PIN, { refetchQueries: [BUSKER_PINS_QUERY] });
  const { data: artistData } = useQuery(HIDDEN_ARTISTS_QUERY, { fetchPolicy: "cache-and-network" });
  const [setArtistHidden] = useMutation(SET_ARTIST_HIDDEN, {
    refetchQueries: [HIDDEN_ARTISTS_QUERY],
  });
  const hiddenArtists = artistData?.hiddenArtists ?? [];
  const { data: hiddenShowData } = useQuery(ADMIN_HIDDEN_EVENTS_QUERY, {
    fetchPolicy: "cache-and-network",
  });
  const [restoreEvent] = useMutation(RESTORE_EVENT, {
    refetchQueries: [ADMIN_HIDDEN_EVENTS_QUERY],
    update: (cache) => forgetEventLists(cache),
  });
  const hiddenShows = hiddenShowData?.adminHiddenEvents ?? [];
  const buskers = buskerData?.buskerPins ?? [];
  const { show, toast } = useToast();
  // A link can open a tab, e.g. /admin?tab=removals from the Inbox.
  const [tab, setTab] = useState<Tab>(
    TABS.includes(initialTab as Tab) ? (initialTab as Tab) : "venues",
  );
  const [makeManager, setMakeManager] = useState<Record<string, boolean>>({});
  const [rejecting, setRejecting] = useState<{
    what: string;
    name: string;
    reject: (note: string) => Promise<unknown>;
  } | null>(null);

  const act = async (work: () => Promise<unknown>, success: string) => {
    try {
      await work();
      show(success, "green");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const submissions = data?.pendingVenueSubmissions ?? [];
  const claims = data?.pendingVenueClaims ?? [];
  const pendingShows = data?.pendingEvents ?? [];
  const recentShows = data?.recentPlayerEvents ?? [];
  const hidden = data?.hiddenVenues ?? [];
  const removals = data?.venuesAwaitingRemoval ?? [];
  const stats = data?.adminStats;
  const reports = data?.pendingShowReports ?? [];
  const readyHosts = data?.hostsReadyForStamp ?? [];

  const tabs: [Tab, string][] = [
    ["venues", `Venues (${submissions.length})`],
    ["claims", `Claims (${claims.length})`],
    ["shows", `Shows (${pendingShows.length})`],
    ["hosting", `Reports (${reports.length})`],
    ["owners", "Owners"],
    ["removals", `Removals (${removals.length})`],
    ["hidden", `Hidden (${hidden.length + hiddenArtists.length + hiddenShows.length})`],
    ["buskers", `Buskers (${buskers.length})`],
  ];

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 760, margin: "0 auto" }}>
      {toast}
      <PageHeader title="Admin" subtitle="BardFinder control panel" />
      <div style={{ padding: "1rem" }}>
        <AdminSearch />
        <OpenFlags />
        <AdminDashboard
          onTab={(t) => {
            if (!(TABS as readonly string[]).includes(t)) return;
            setTab(t as Tab);
            document.getElementById("admin-tabs")?.scrollIntoView({ behavior: "smooth" });
          }}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4,1fr)",
            gap: 8,
            marginBottom: 14,
          }}
        >
          {[
            { label: "VENUES", value: stats?.venues, color: "#2f6584" },
            { label: "SHOWS", value: stats?.events, color: "#a8436b" },
            { label: "PLAYERS", value: stats?.players, color: "#5a4a94" },
            { label: "GOING", value: stats?.rsvps, color: "#2f7048" },
          ].map((s) => (
            <div
              key={s.label}
              style={{
                background: `${s.color}10`,
                border: `1px solid ${s.color}30`,
                borderRadius: "1rem",
                padding: "10px 4px",
                textAlign: "center",
              }}
            >
              <p
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 900,
                  color: "#241c2b",
                  fontSize: "1.2rem",
                  margin: "0 0 2px",
                }}
              >
                {s.value ?? "–"}
              </p>
              <p
                style={{
                  color: "#241c2b",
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

        <div
          id="admin-tabs"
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

        {loading && !data && (
          <div className="skeleton" style={{ height: 200, borderRadius: "1.25rem" }} />
        )}

        {tab === "venues" &&
          data &&
          (submissions.length === 0 ? (
            <Empty icon="📍">No venue submissions waiting</Empty>
          ) : (
            submissions.map((s) => (
              <div key={s.id} style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <p
                    style={{
                      fontFamily: "'Space Mono', monospace",
                      fontWeight: 800,
                      color: "#241c2b",
                      fontSize: "15px",
                      margin: "0 0 2px",
                    }}
                  >
                    {s.name}
                  </p>
                  <span
                    style={{
                      color: "#5d5163",
                      fontSize: "11px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {when(s.createdAt)}
                  </span>
                </div>
                <p style={small}>
                  {typeName(s.venueType)} · {s.address}
                </p>
                <p style={{ ...small, color: "#241c2b" }}>{s.description}</p>
                <p style={small}>
                  📍{" "}
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=18/${s.latitude}/${s.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#2f6584" }}
                  >
                    {s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}
                  </a>
                  {s.venueType === "house_show" && " (shown rounded to the neighbourhood)"}
                </p>
                {(s.eventDate || s.capacity) && (
                  <p style={small}>
                    {s.eventDate ? `📅 ${dayText(s.eventDate)}` : ""}
                    {s.endDate ? ` to ${dayText(s.endDate)}` : ""}
                    {s.startTime ? ` · ${s.startTime}–${s.endTime ?? "?"}` : ""}
                    {s.capacity ? ` · 👥 up to ${s.capacity}` : ""}
                  </p>
                )}
                {s.admission && (
                  <p style={small}>
                    {[
                      s.genre,
                      s.admission === "COVER"
                        ? `${((s.coverCents ?? 0) / 100).toFixed(2)} cover`
                        : s.admission === "PWYC"
                          ? "Pay what you can"
                          : "Free",
                      ageText(s.ageLimit),
                      rainText(s.rainPlan),
                      s.confirmedHouseRules ? "✓ host checklist" : "✗ host checklist",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {s.lineup.length > 0 && (
                  <p style={small}>
                    🎸{" "}
                    {s.lineup.map((d) => `${d.day}: ${d.bands.replace(/\n/g, ", ")}`).join(" | ")}
                  </p>
                )}
                {[s.phone, s.website, s.instagram, s.facebook].some(Boolean) && (
                  <p style={small}>
                    {[s.phone, s.website, s.instagram, s.facebook].filter(Boolean).join(" · ")}
                  </p>
                )}
                {s.showCode && (
                  <p style={small}>
                    🔎 Their post or bio should show the link{" "}
                    <strong>
                      {window.location.host}/{s.showCode}
                    </strong>
                  </p>
                )}
                {s.socialLink && (
                  <p style={small}>
                    🔗{" "}
                    <a
                      href={s.socialLink}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "#2f6584", wordBreak: "break-all" }}
                    >
                      {s.socialLink}
                    </a>
                  </p>
                )}
                <div
                  style={{
                    background: "#fbf4e3",
                    borderRadius: "0.75rem",
                    padding: "8px 10px",
                    margin: "8px 0",
                  }}
                >
                  <p
                    style={{
                      color: "#241c2b",
                      fontWeight: 700,
                      margin: "0 0 4px",
                      fontSize: "10px",
                      letterSpacing: "0.1em",
                    }}
                  >
                    CONFIRMATIONS
                  </p>
                  <p style={{ ...small, margin: 0 }}>
                    By {s.submitterName ?? "a player"} on {when(s.confirmedAt)} at{" "}
                    {showTime(s.confirmedAt)}: accurate ✓{s.confirmedAdult ? " · 18+ ✓" : ""}
                    {s.confirmedPermission ? " · permission to host ✓" : ""}
                  </p>
                </div>
                {isOneOff(s.venueType) ? (
                  <p style={{ ...small, margin: "0 0 10px" }}>
                    Approved, {s.submitterName ?? "the submitter"} runs it and each day goes live.
                  </p>
                ) : (
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      color: "#241c2b",
                      fontSize: "12px",
                      margin: "0 0 10px",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={makeManager[s.id] ?? false}
                      onChange={(e) => setMakeManager((m) => ({ ...m, [s.id]: e.target.checked }))}
                      style={{ width: 16, height: 16, accentColor: "#9cc6e6" }}
                    />
                    Make {s.submitterName ?? "the submitter"} the venue&apos;s manager
                  </label>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    style={button("#a6d9b9")}
                    onClick={() =>
                      act(
                        () =>
                          reviewSubmission({
                            variables: {
                              id: s.id,
                              approve: true,
                              makeManager: makeManager[s.id] ?? false,
                            },
                          }),
                        `✓ ${s.name} is on the map`,
                      )
                    }
                  >
                    ✓ Approve
                  </button>
                  <button
                    type="button"
                    style={button(
                      "rgba(242,178,166,0.1)",
                      "#f2b2a6",
                      "1px solid rgba(242,178,166,0.3)",
                    )}
                    onClick={() =>
                      setRejecting({
                        what: "Venue",
                        name: s.name,
                        reject: (note) =>
                          reviewSubmission({ variables: { id: s.id, approve: false, note } }),
                      })
                    }
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          ))}

        {tab === "claims" &&
          data &&
          (claims.length === 0 ? (
            <Empty icon="🏷️">No claims waiting</Empty>
          ) : (
            claims.map((c) => (
              <div key={c.id} style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <Link
                    href={`/venue/${c.venue.id}`}
                    style={{
                      fontFamily: "'Space Mono', monospace",
                      fontWeight: 800,
                      color: "#241c2b",
                      fontSize: "15px",
                      margin: "0 0 2px",
                    }}
                  >
                    {venueIcon(c.venue.venueType)} {c.venue.name}
                  </Link>
                  <span
                    style={{
                      color: "#5d5163",
                      fontSize: "11px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {when(c.createdAt)}
                  </span>
                </div>
                {c.venue.address && <p style={small}>{c.venue.address}</p>}
                <p style={{ ...small, color: "#241c2b" }}>
                  {c.contactName} · {claimRoleLabel(c.role)}
                  {c.claimantName ? ` · player ${c.claimantName}` : ""}
                </p>
                <p style={small}>
                  ✉️{" "}
                  <a href={`mailto:${c.contactEmail}`} style={{ color: "#2f6584" }}>
                    {c.contactEmail}
                  </a>
                  {c.contactPhone ? ` · 📞 ${c.contactPhone}` : ""}
                </p>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button
                    type="button"
                    style={button("#a6d9b9")}
                    onClick={() =>
                      act(
                        () => reviewClaim({ variables: { id: c.id, approve: true } }),
                        `✓ ${c.contactName} now manages ${c.venue.name}`,
                      )
                    }
                  >
                    ✓ Approve
                  </button>
                  <button
                    type="button"
                    style={button(
                      "rgba(242,178,166,0.1)",
                      "#f2b2a6",
                      "1px solid rgba(242,178,166,0.3)",
                    )}
                    onClick={() =>
                      setRejecting({
                        what: "Claim",
                        name: `${c.contactName} for ${c.venue.name}`,
                        reject: (note) =>
                          reviewClaim({ variables: { id: c.id, approve: false, note } }),
                      })
                    }
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          ))}

        {tab === "shows" && data && (
          <>
            <h3
              style={{
                color: "#241c2b",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.1em",
                margin: "0 0 10px",
              }}
            >
              WAITING FOR APPROVAL
            </h3>
            {pendingShows.length === 0 ? (
              <p style={{ ...small, marginBottom: 16 }}>
                No shows waiting. (New shows from players go live straight away while approval is
                off.)
              </p>
            ) : (
              pendingShows.map((e) => (
                <div key={e.id} style={card}>
                  <Link
                    href={`/event/${e.id}`}
                    style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px" }}
                  >
                    {e.title}
                  </Link>
                  <p style={small}>
                    {e.artistName} · {e.venue.name} · {when(e.startsAt)} {showTime(e.startsAt)}
                  </p>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      style={button("#a6d9b9")}
                      onClick={() =>
                        act(() => approveEvent({ variables: { id: e.id } }), "✓ Show approved")
                      }
                    >
                      ✓ Approve
                    </button>
                    <button
                      type="button"
                      style={button(
                        "rgba(242,178,166,0.1)",
                        "#f2b2a6",
                        "1px solid rgba(242,178,166,0.3)",
                      )}
                      onClick={() =>
                        act(() => hideEvent({ variables: { id: e.id } }), "Show hidden")
                      }
                    >
                      Hide
                    </button>
                  </div>
                </div>
              ))
            )}
            <h3
              style={{
                color: "#241c2b",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.1em",
                margin: "16px 0 10px",
              }}
            >
              RECENT SHOWS FROM PLAYERS
            </h3>
            {recentShows.length === 0 ? (
              <Empty icon="🎤">No upcoming shows from players</Empty>
            ) : (
              recentShows.map((e) => (
                <div
                  key={e.id}
                  style={{
                    ...card,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <Link
                      href={`/event/${e.id}`}
                      style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px" }}
                    >
                      {e.title}
                    </Link>
                    <p style={{ ...small, margin: 0 }}>
                      {e.artistName} · {e.venue.name} · {when(e.startsAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    style={{
                      ...button(
                        "rgba(242,178,166,0.1)",
                        "#f2b2a6",
                        "1px solid rgba(242,178,166,0.3)",
                      ),
                      flex: "none",
                      padding: "8px 14px",
                    }}
                    onClick={() => act(() => hideEvent({ variables: { id: e.id } }), "Show hidden")}
                  >
                    Hide
                  </button>
                </div>
              ))
            )}
          </>
        )}

        {tab === "hidden" &&
          hiddenShows.map((e) => (
            <div
              key={e.id}
              style={{
                ...card,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <Link
                  href={`/event/${e.id}`}
                  style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px" }}
                >
                  🎤 {e.title}
                </Link>
                <p style={{ ...small, margin: 0 }}>
                  Show · {e.artistName} · {e.venue.name} · {when(e.startsAt)}
                </p>
              </div>
              <button
                type="button"
                className="bf-button bf-button-primary"
                style={{ fontSize: "12px", padding: "8px 14px", whiteSpace: "nowrap" }}
                onClick={() =>
                  act(() => restoreEvent({ variables: { id: e.id } }), `${e.title} is back`)
                }
              >
                Put Back
              </button>
            </div>
          ))}
        {tab === "hidden" &&
          hiddenArtists.map((a) => (
            <div
              key={a.id}
              style={{
                ...card,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <Link
                  href={`/artists/${a.id}`}
                  style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px" }}
                >
                  🎸 {a.name}
                </Link>
                <p style={{ ...small, margin: 0 }}>Artist profile · {a.genre}</p>
              </div>
              <button
                type="button"
                className="bf-button bf-button-primary"
                style={{ fontSize: "12px", padding: "8px 14px", whiteSpace: "nowrap" }}
                onClick={() =>
                  act(
                    () => setArtistHidden({ variables: { id: a.id, hidden: false } }),
                    `${a.name} is back`,
                  )
                }
              >
                Put Back
              </button>
            </div>
          ))}
        {tab === "hidden" &&
          data &&
          (hidden.length === 0
            ? hiddenArtists.length === 0 &&
              hiddenShows.length === 0 && <Empty icon="🙈">Nothing hidden</Empty>
            : hidden.map((v) => (
                <div
                  key={v.id}
                  style={{
                    ...card,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <Link
                      href={`/venue/${v.id}`}
                      style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px" }}
                    >
                      {venueIcon(v.venueType)} {v.name}
                    </Link>
                    {v.address && <p style={{ ...small, margin: 0 }}>{v.address}</p>}
                  </div>
                  <button
                    type="button"
                    className="bf-button bf-button-primary"
                    style={{ fontSize: "12px", padding: "8px 14px", whiteSpace: "nowrap" }}
                    onClick={() =>
                      act(
                        () => setHidden({ variables: { venueId: v.id, hidden: false } }),
                        `${v.name} is back on the map`,
                      )
                    }
                  >
                    Put Back
                  </button>
                </div>
              )))}

        {tab === "hosting" && (
          <AdminHosting
            reports={reports}
            hosts={readyHosts}
            onDone={(text, ok) => show(text, ok ? "green" : "red")}
          />
        )}
        {tab === "owners" && <AdminOwners />}
        {tab === "removals" && (
          <AdminRemovals onDone={(text, ok) => show(text, ok ? "green" : "red")} />
        )}

        {tab === "buskers" &&
          (buskers.length === 0 ? (
            <Empty icon="🎵">No buskers on the map right now</Empty>
          ) : (
            buskers.map((b) => (
              <div
                key={b.id}
                style={{
                  ...card,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px", margin: 0 }}>
                    {b.kind === "SPOTTED" ? "Spotted busker" : `🎵 ${b.name}`}
                  </p>
                  <p style={{ ...small, margin: 0 }}>
                    {b.genre}
                    {b.description ? ` · ${b.description}` : ""} · {timeLeft(b.expiresAt)}
                  </p>
                  {b.tipUrl && (
                    <p style={{ ...small, margin: 0, wordBreak: "break-all" }}>💰 {b.tipUrl}</p>
                  )}
                </div>
                <button
                  type="button"
                  style={{
                    ...button(
                      "rgba(242,178,166,0.1)",
                      "#f2b2a6",
                      "1px solid rgba(242,178,166,0.3)",
                    ),
                    flex: "none",
                    padding: "8px 14px",
                  }}
                  onClick={() => act(() => endPin({ variables: { id: b.id } }), "Pin removed")}
                >
                  Remove
                </button>
              </div>
            ))
          ))}
      </div>
      <RejectDialog
        target={rejecting}
        onClose={() => setRejecting(null)}
        onReject={async (note) => {
          if (!rejecting) return null;
          try {
            await rejecting.reject(note);
            show(`${rejecting.what} rejected`, "red");
            return null;
          } catch (err) {
            return errorMessage(err);
          }
        }}
      />
    </div>
  );
}
