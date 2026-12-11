"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import {
  MY_SUPPORT_REQUESTS_QUERY,
  SEND_SUPPORT_REQUEST,
  SUPPORT_VENUE_QUERY,
  INBOX_QUERY,
  INBOX_UNREAD_QUERY,
} from "@/client/operations";
import { inputStyle, labelStyle } from "@/client/venues/form-ui";
import { noticeAge } from "@/lib/inbox";
import { STATUS_COLOR, STATUS_LABEL, stageSteps, type SupportStatus } from "./stages";

// Contact BardFinder: ask an admin to look at something, and follow your requests through
// Sent → Looking Into It → Resolved or Declined. Opened from Settings, or from the notice that
// an admin took a venue off you (with ?venue=, which makes it a request to review that).

const MESSAGE_MAX = 1000;

const card = {
  background: "rgba(10,10,30,0.9)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "1.25rem",
  padding: "16px",
  marginBottom: 12,
} as const;

const sectionTitle = {
  color: "rgba(255,255,255,0.45)",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.12em",
  margin: "4px 0 10px",
} as const;

/** Sent → Looking Into It → Resolved, as three dots on a line. */
function Stages({ status }: { status: SupportStatus }) {
  const steps = stageSteps(status);
  return (
    <ol
      aria-label={`Status: ${STATUS_LABEL[status]}`}
      style={{ display: "flex", gap: 6, listStyle: "none", padding: 0, margin: "10px 0 0" }}
    >
      {steps.map((step) => (
        <li
          key={step.label}
          style={{
            flex: 1,
            borderTop: `3px solid ${step.done ? STATUS_COLOR[status] : "rgba(255,255,255,0.12)"}`,
            paddingTop: 4,
            fontSize: "11px",
            color: step.done ? "white" : "rgba(255,255,255,0.4)",
            fontWeight: step.done ? 700 : 500,
          }}
        >
          {step.label}
        </li>
      ))}
    </ol>
  );
}

export function HelpScreen({ venueId }: { venueId: string | null }) {
  const { show, toast } = useToast();
  const { data: venueData } = useQuery(SUPPORT_VENUE_QUERY, {
    variables: { id: venueId ?? "" },
    skip: !venueId,
  });
  const venue = venueId ? (venueData?.venue ?? null) : null;
  const { data, loading } = useQuery(MY_SUPPORT_REQUESTS_QUERY, {
    fetchPolicy: "cache-and-network",
  });
  const [send, { loading: sending }] = useMutation(SEND_SUPPORT_REQUEST, {
    refetchQueries: [MY_SUPPORT_REQUESTS_QUERY, INBOX_QUERY, INBOX_UNREAD_QUERY],
  });
  // null until they type: then the venue form's suggested text stays until they change it.
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const aboutVenue = venueId !== null;
  const suggested = venue
    ? `I think ${venue.name} was taken off my account by mistake. Please take another look.`
    : "";
  const message = typed ?? suggested;
  const requests = data?.mySupportRequests ?? [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (message.trim().length < 5) {
      setError("Tell us a little about what happened");
      return;
    }
    try {
      await send({
        variables: {
          kind: aboutVenue ? "VENUE_REMOVED" : "GENERAL",
          venueId,
          message: message.trim(),
        },
      });
      setTyped("");
      show("Request sent. We'll answer in your Inbox.", "green");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 640, margin: "0 auto" }}>
      {toast}
      <PageHeader title="💬 Contact BardFinder" subtitle="Ask us to look at something" />
      <div style={{ padding: "1rem" }}>
        <form onSubmit={submit} style={card} aria-label="New request">
          <h2 style={{ color: "white", fontSize: "15px", fontWeight: 800, margin: "0 0 4px" }}>
            {aboutVenue ? `Ask for a Review${venue ? `: ${venue.name}` : ""}` : "New Request"}
          </h2>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "12px", margin: "0 0 12px" }}>
            {aboutVenue
              ? "Tell us why you should still run this venue. An admin checks it, and can give it back to you."
              : "Something wrong with a venue, a show or your account? An admin reads every request."}
          </p>
          <label htmlFor="support-message" style={labelStyle}>
            {aboutVenue ? "What Happened" : "How Can We Help?"}
          </label>
          <textarea
            id="support-message"
            className="dark-input"
            style={{ ...inputStyle, minHeight: 110, resize: "vertical" }}
            value={message}
            maxLength={MESSAGE_MAX}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Tell us what happened and what you'd like us to do."
          />
          <p
            style={{
              color: "rgba(255,255,255,0.35)",
              fontSize: "11px",
              margin: "4px 0 10px",
              textAlign: "right",
            }}
          >
            {message.length}/{MESSAGE_MAX}
          </p>
          {error && (
            <p role="alert" style={{ color: "#fca5a5", fontSize: "13px", margin: "0 0 10px" }}>
              {error}
            </p>
          )}
          <button type="submit" className="bf-button bf-button-primary" disabled={sending}>
            Send Request
          </button>
        </form>

        <section aria-label="Your requests">
          <h2 style={sectionTitle}>YOUR REQUESTS</h2>
          {loading && !data && (
            <div className="skeleton" style={{ height: 100, borderRadius: "1.25rem" }} />
          )}
          {data && requests.length === 0 && (
            <div style={{ ...card, textAlign: "center" }}>
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", margin: 0 }}>
                No requests yet. When you send one, you can follow it here.
              </p>
            </div>
          )}
          {requests.map((r) => (
            <article key={r.id} style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <p style={{ color: "white", fontWeight: 700, fontSize: "13px", margin: 0 }}>
                  {r.venue ? `Review: ${r.venue.name}` : "Request"}
                </p>
                <span
                  style={{
                    color: STATUS_COLOR[r.status],
                    fontSize: "11px",
                    fontWeight: 800,
                    whiteSpace: "nowrap",
                  }}
                >
                  {STATUS_LABEL[r.status]}
                </span>
              </div>
              <p
                style={{
                  color: "rgba(255,255,255,0.65)",
                  fontSize: "12px",
                  margin: "6px 0 0",
                  whiteSpace: "pre-wrap",
                }}
              >
                {r.message}
              </p>
              {r.adminNote && (
                <p
                  style={{
                    color: "#a5f3fc",
                    fontSize: "12px",
                    margin: "8px 0 0",
                    padding: "8px 10px",
                    borderRadius: 10,
                    background: "rgba(34,211,238,0.08)",
                  }}
                >
                  <strong>BardFinder:</strong> {r.adminNote}
                </p>
              )}
              <Stages status={r.status} />
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: "8px 0 0" }}>
                Sent {noticeAge(r.createdAt)}
              </p>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
