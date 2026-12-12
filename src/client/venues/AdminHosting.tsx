"use client";

import { useMutation } from "@apollo/client/react";
import Link from "next/link";
import { ADMIN_QUERY, GIVE_HOST_STAMP, REVIEW_SHOW_REPORT } from "@/client/operations";
import { REPORT_REASONS } from "@/lib/hosting";

// Admin: reports about shows (uphold, uphold as serious, or dismiss), and hosts whose numbers
// are good enough for the Approved Host stamp.

type Report = {
  id: string;
  reason: string;
  note?: string | null;
  createdAt: string;
  reporterName: string;
  event: { id: string; title: string; startsAt: string };
};

const card = {
  background: "rgba(251,244,227,0.6)",
  border: "2px solid #241c2b",
  borderRadius: "1rem",
  padding: "12px 14px",
  marginBottom: 10,
  fontSize: "13px",
  color: "#241c2b",
} as const;

export function AdminHosting({
  reports,
  hosts,
  onDone,
}: {
  reports: Report[];
  hosts: { id: string; name: string }[];
  onDone: (text: string, ok: boolean) => void;
}) {
  const refetch = { refetchQueries: [ADMIN_QUERY] };
  const [review, { loading: reviewing }] = useMutation(REVIEW_SHOW_REPORT, refetch);
  const [stamp, { loading: stamping }] = useMutation(GIVE_HOST_STAMP, refetch);

  const decide = async (id: string, uphold: boolean, serious = false) => {
    try {
      await review({ variables: { id, uphold, serious } });
      onDone(uphold ? (serious ? "Upheld as serious" : "Upheld") : "Dismissed", true);
    } catch (err) {
      onDone(err instanceof Error ? err.message : "Couldn't save that", false);
    }
  };

  const give = async (userId: string, name: string) => {
    try {
      await stamp({ variables: { userId } });
      onDone(`${name} is an Approved Host`, true);
    } catch (err) {
      onDone(err instanceof Error ? err.message : "Couldn't save that", false);
    }
  };

  return (
    <>
      <h3 style={{ fontSize: "14px", margin: "4px 0 10px" }}>Reports ({reports.length})</h3>
      {reports.length === 0 && <p style={{ fontSize: "13px" }}>No reports waiting.</p>}
      {reports.map((r) => (
        <div key={r.id} style={card}>
          <Link href={`/event/${r.event.id}`} style={{ fontWeight: 800, color: "#241c2b" }}>
            {r.event.title}
          </Link>
          <p style={{ margin: "4px 0" }}>
            ⚑ {REPORT_REASONS.find((x) => x.value === r.reason)?.label ?? r.reason}
            {r.note ? `: "${r.note}"` : ""}
          </p>
          <p style={{ margin: "0 0 8px", color: "#5d5163", fontSize: "12px" }}>
            From {r.reporterName}. Deciding settles every report on this show.
          </p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className="bf-button"
              disabled={reviewing}
              onClick={() => decide(r.id, true)}
            >
              Uphold
            </button>
            <button
              type="button"
              className="bf-button bf-button-danger"
              disabled={reviewing}
              onClick={() => decide(r.id, true, true)}
            >
              Uphold as serious
            </button>
            <button
              type="button"
              className="bf-button bf-button-outlined"
              disabled={reviewing}
              onClick={() => decide(r.id, false)}
            >
              Dismiss
            </button>
          </div>
        </div>
      ))}

      <h3 style={{ fontSize: "14px", margin: "18px 0 6px" }}>
        Ready for the Approved Host stamp ({hosts.length})
      </h3>
      <p style={{ fontSize: "12px", color: "#5d5163", margin: "0 0 10px" }}>
        5 good shows over 2+ months, 75+ people checked in, 90%+ thumbs up, no upheld report in 3
        months. Look over their shows before saying yes.
      </p>
      {hosts.length === 0 && <p style={{ fontSize: "13px" }}>Nobody yet.</p>}
      {hosts.map((h) => (
        <div
          key={h.id}
          style={{
            ...card,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <strong>{h.name}</strong>
          <button
            type="button"
            className="bf-button"
            disabled={stamping}
            onClick={() => give(h.id, h.name)}
          >
            🎸 Give the stamp
          </button>
        </div>
      ))}
    </>
  );
}
