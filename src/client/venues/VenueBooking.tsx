"use client";

import { useMutation } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "@/client/apollo/errors";
import {
  APPLY_TO_SLOT,
  CLAIM_VENUE,
  REQUEST_TO_PLAY,
  SET_VENUE_HIDDEN,
  SET_VENUE_MANAGER,
  VENUE_QUERY,
} from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { genreLabel } from "@/lib/character";
import { torontoDay } from "@/lib/toronto-time";
import {
  CLAIM_ROLES,
  firstProblem,
  playRequestSchema,
  REQUEST_GENRES,
  slotApplicationSchema,
  venueClaimSchema,
} from "@/lib/venue-forms";
import { dayText, ErrorNote, Field, inputStyle } from "./form-ui";

// The venue page's booking parts: open slots artists can apply for, Request to Play, the claim
// form ("Run this venue?"), the manager's dashboard link, and the admin tools.

type Slot = {
  id: string;
  title: string;
  date: string;
  pay?: string | null;
  description?: string | null;
  genres: string[];
  appliedByMe: boolean;
};

export type BookingVenue = {
  id: string;
  name: string;
  hidden: boolean;
  hasManager: boolean;
  managedByMe: boolean;
  canManage: boolean;
  myClaim?: { status: string } | null;
  myPlayRequest?: { status: string } | null;
  openSlots: Slot[];
};

/**
 * A form in a dialog: the title, the fields, and Cancel (blue outlined) and the save button
 * (solid blue). After `onSubmit` succeeds it shows `done` with one Done button instead.
 */
function FormDialog({
  open,
  title,
  intro,
  submitLabel,
  busy,
  done,
  onSubmit,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  intro: string;
  submitLabel: string;
  busy: boolean;
  done: ReactNode | null;
  /** Returns a problem to show, or null when it worked. */
  onSubmit: () => Promise<string | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError(null);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const submit = async () => {
    setError(null);
    const problem = await onSubmit();
    if (problem) {
      setError(problem);
      soundError();
    }
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="bf-dialog"
      onClose={onClose}
      style={{ maxHeight: "calc(100vh - 2rem)", overflowY: "auto" }}
    >
      {done ? (
        <div style={{ textAlign: "center" }}>
          {done}
          <button
            type="button"
            className="bf-button bf-button-primary"
            onClick={() => ref.current?.close()}
            style={{ marginTop: 20 }}
          >
            Done
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div>
            <h2
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                color: "white",
                fontSize: "1.2rem",
                margin: "0 0 4px",
              }}
            >
              {title}
            </h2>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "12px", margin: 0 }}>{intro}</p>
          </div>
          {error && <ErrorNote>{error}</ErrorNote>}
          {children}
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
            <button
              type="button"
              className="bf-button bf-button-outlined"
              onClick={() => ref.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className="bf-button bf-button-primary" disabled={busy}>
              {busy ? "Sending..." : submitLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function DoneMessage({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <div aria-hidden style={{ fontSize: "3rem", marginBottom: 12 }}>
        {icon}
      </div>
      <h2
        style={{
          fontFamily: "Poppins,sans-serif",
          fontWeight: 900,
          color: "white",
          fontSize: "1.3rem",
          margin: "0 0 8px",
        }}
      >
        {title}
      </h2>
      <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", lineHeight: 1.7, margin: 0 }}>
        {children}
      </p>
    </>
  );
}

const nameInput = (id: string, value: string, set: (v: string) => void) => (
  <Field id={id} label="ARTIST / BAND NAME *">
    <input
      id={id}
      style={inputStyle}
      value={value}
      maxLength={60}
      onChange={(e) => set(e.target.value)}
      placeholder="Your stage name or band name"
    />
  </Field>
);

function ClaimDialog({
  venue,
  email,
  open,
  onClose,
}: {
  venue: BookingVenue;
  email: string;
  open: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    role: "owner",
    contactName: "",
    contactEmail: email,
    contactPhone: "",
  });
  const [done, setDone] = useState(false);
  const [claim, { loading }] = useMutation(CLAIM_VENUE);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <FormDialog
      open={open}
      title={`Claim ${venue.name}`}
      intro="Tell us your role at this venue. We'll verify and activate your dashboard within 48 hours."
      submitLabel="Submit Claim"
      busy={loading}
      done={
        done ? (
          <DoneMessage icon="✅" title="Request Submitted!">
            We&apos;ll verify your connection to {venue.name} and activate your venue dashboard
            within 48 hours.
          </DoneMessage>
        ) : null
      }
      onClose={() => {
        setDone(false);
        onClose();
      }}
      onSubmit={async () => {
        const problem = firstProblem(venueClaimSchema, form);
        if (problem) return problem;
        try {
          await claim({ variables: { venueId: venue.id, input: form } });
          soundBuy();
          setDone(true);
          return null;
        } catch (err) {
          return errorMessage(err);
        }
      }}
    >
      <Field id="claim-role" label="YOUR ROLE">
        <select
          id="claim-role"
          style={inputStyle}
          value={form.role}
          onChange={(e) => set("role")(e.target.value)}
        >
          {CLAIM_ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="claim-name" label="YOUR NAME">
        <input
          id="claim-name"
          style={inputStyle}
          value={form.contactName}
          maxLength={60}
          autoComplete="name"
          onChange={(e) => set("contactName")(e.target.value)}
          placeholder="Full name"
        />
      </Field>
      <Field id="claim-email" label="CONTACT EMAIL" hint="Only BardFinder's admins see this.">
        <input
          id="claim-email"
          type="email"
          style={inputStyle}
          value={form.contactEmail}
          autoComplete="email"
          onChange={(e) => set("contactEmail")(e.target.value)}
          placeholder="your@email.com"
        />
      </Field>
      <Field id="claim-phone" label="PHONE (optional)">
        <input
          id="claim-phone"
          type="tel"
          style={inputStyle}
          value={form.contactPhone}
          maxLength={30}
          autoComplete="tel"
          onChange={(e) => set("contactPhone")(e.target.value)}
          placeholder="(416) 555-0123"
        />
      </Field>
    </FormDialog>
  );
}

function RequestDialog({
  venue,
  open,
  onClose,
}: {
  venue: BookingVenue;
  open: boolean;
  onClose: () => void;
}) {
  const empty = {
    artistName: "",
    genre: "",
    spotifyUrl: "",
    instagram: "",
    message: "",
    preferredDate: "",
  };
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState(false);
  const [request, { loading }] = useMutation(REQUEST_TO_PLAY, {
    refetchQueries: [{ query: VENUE_QUERY, variables: { id: venue.id } }],
  });
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <FormDialog
      open={open}
      title={`Request to Play at ${venue.name}`}
      intro="Tell them about your act. They'll review and get back to you."
      submitLabel="Send Request"
      busy={loading}
      done={
        done ? (
          <DoneMessage icon="🎸" title="Request Sent!">
            {venue.hasManager
              ? `${venue.name} will review your request. You'll see their answer on this page.`
              : `${venue.name} isn't on BardFinder yet. Your request waits here for them, and you'll see their answer on this page.`}
          </DoneMessage>
        ) : null
      }
      onClose={() => {
        if (done) setForm(empty);
        setDone(false);
        onClose();
      }}
      onSubmit={async () => {
        const problem = firstProblem(playRequestSchema(), form);
        if (problem) return problem;
        try {
          await request({ variables: { venueId: venue.id, input: form } });
          soundBuy();
          setDone(true);
          return null;
        } catch (err) {
          return errorMessage(err);
        }
      }}
    >
      {nameInput("request-name", form.artistName, set("artistName"))}
      <Field id="request-genre" label="GENRE">
        <select
          id="request-genre"
          style={inputStyle}
          value={form.genre}
          onChange={(e) => set("genre")(e.target.value)}
        >
          <option value="">Pick a genre</option>
          {REQUEST_GENRES.map((g) => (
            <option key={g} value={g}>
              {g === "other" ? "Other" : genreLabel(g)}
            </option>
          ))}
        </select>
      </Field>
      <Field id="request-date" label="PREFERRED DATE (optional)">
        <input
          id="request-date"
          type="date"
          min={torontoDay()}
          style={inputStyle}
          value={form.preferredDate}
          onChange={(e) => set("preferredDate")(e.target.value)}
        />
      </Field>
      <Field id="request-spotify" label="SPOTIFY LINK (optional but recommended)">
        <input
          id="request-spotify"
          type="url"
          style={inputStyle}
          value={form.spotifyUrl}
          onChange={(e) => set("spotifyUrl")(e.target.value)}
          placeholder="https://open.spotify.com/artist/..."
        />
      </Field>
      <Field id="request-instagram" label="INSTAGRAM (optional)">
        <input
          id="request-instagram"
          style={inputStyle}
          value={form.instagram}
          onChange={(e) => set("instagram")(e.target.value)}
          placeholder="@yourband"
        />
      </Field>
      <Field id="request-message" label="MESSAGE TO VENUE (optional)">
        <textarea
          id="request-message"
          style={{ ...inputStyle, minHeight: 80, resize: "vertical" }}
          value={form.message}
          maxLength={500}
          onChange={(e) => set("message")(e.target.value)}
          placeholder="Tell them about your act, what dates you're available, what you're looking for..."
        />
      </Field>
    </FormDialog>
  );
}

function ApplyDialog({ slot, onClose }: { slot: Slot | null; onClose: () => void }) {
  const empty = { artistName: "", spotifyUrl: "", instagram: "", message: "" };
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState(false);
  const [apply, { loading }] = useMutation(APPLY_TO_SLOT);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <FormDialog
      open={slot !== null}
      title={`Apply: ${slot?.title ?? ""}`}
      intro="The venue sees your name, links and message."
      submitLabel="Apply"
      busy={loading}
      done={
        done ? (
          <DoneMessage icon="🎸" title="Applied!">
            The venue will look at your application and reach out if it&apos;s a fit.
          </DoneMessage>
        ) : null
      }
      onClose={() => {
        if (done) setForm(empty);
        setDone(false);
        onClose();
      }}
      onSubmit={async () => {
        if (!slot) return null;
        const problem = firstProblem(slotApplicationSchema, form);
        if (problem) return problem;
        try {
          await apply({ variables: { slotId: slot.id, input: form } });
          soundBuy();
          setDone(true);
          return null;
        } catch (err) {
          return errorMessage(err);
        }
      }}
    >
      {nameInput("apply-name", form.artistName, set("artistName"))}
      <Field id="apply-spotify" label="SPOTIFY LINK (optional but recommended)">
        <input
          id="apply-spotify"
          type="url"
          style={inputStyle}
          value={form.spotifyUrl}
          onChange={(e) => set("spotifyUrl")(e.target.value)}
          placeholder="https://open.spotify.com/artist/..."
        />
      </Field>
      <Field id="apply-instagram" label="INSTAGRAM (optional)">
        <input
          id="apply-instagram"
          style={inputStyle}
          value={form.instagram}
          onChange={(e) => set("instagram")(e.target.value)}
          placeholder="@yourband"
        />
      </Field>
      <Field id="apply-message" label="MESSAGE (optional)">
        <textarea
          id="apply-message"
          style={{ ...inputStyle, minHeight: 80, resize: "vertical" }}
          value={form.message}
          maxLength={500}
          onChange={(e) => set("message")(e.target.value)}
          placeholder="Why you're a fit for this night..."
        />
      </Field>
    </FormDialog>
  );
}

const REQUEST_STATUS: Record<string, string> = {
  PENDING: "🎸 Request Sent · Waiting",
  APPROVED: "✅ Request Approved",
  DECLINED: "🎸 Request to Play",
};

/** Open slots, Request to Play, the claim link and the dashboard link. */
export function VenueBooking({ venue, email }: { venue: BookingVenue; email: string }) {
  const [dialog, setDialog] = useState<"claim" | "request" | null>(null);
  const [applying, setApplying] = useState<Slot | null>(null);
  const requestStatus = venue.myPlayRequest?.status;
  const waiting = requestStatus === "PENDING";
  const claimStatus = venue.myClaim?.status;

  return (
    <>
      {venue.openSlots.length > 0 && (
        <div
          style={{
            background: "rgba(10,10,30,0.9)",
            border: "1px solid rgba(251,191,36,0.25)",
            borderRadius: "1.25rem",
            padding: "16px",
            marginBottom: 14,
          }}
        >
          <h3
            style={{
              color: "rgba(255,255,255,0.6)",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.1em",
              margin: "0 0 12px",
            }}
          >
            📋 OPEN SLOTS
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {venue.openSlots.map((slot) => (
              <div
                key={slot.id}
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "1rem",
                  padding: "12px 14px",
                }}
              >
                <p
                  style={{
                    fontFamily: "Poppins,sans-serif",
                    fontWeight: 800,
                    color: "white",
                    fontSize: "14px",
                    margin: "0 0 2px",
                  }}
                >
                  {slot.title}
                </p>
                <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "12px", margin: "0 0 6px" }}>
                  {dayText(slot.date)}
                  {slot.pay ? ` · ${slot.pay}` : ""}
                  {slot.genres.length > 0 ? ` · ${slot.genres.map(genreLabel).join(", ")}` : ""}
                </p>
                {slot.description && (
                  <p
                    style={{
                      color: "rgba(255,255,255,0.6)",
                      fontSize: "12px",
                      margin: "0 0 8px",
                      lineHeight: 1.5,
                    }}
                  >
                    {slot.description}
                  </p>
                )}
                {!venue.canManage &&
                  (slot.appliedByMe ? (
                    <span style={{ color: "#86efac", fontSize: "12px", fontWeight: 700 }}>
                      ✓ Applied
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setApplying(slot)}
                      style={{
                        padding: "8px 16px",
                        background: "rgba(251,191,36,0.12)",
                        border: "1px solid rgba(251,191,36,0.4)",
                        borderRadius: 999,
                        color: "#fbbf24",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      🎸 Apply
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
        {venue.canManage ? (
          <Link
            href={`/venue/${venue.id}/dashboard`}
            style={{
              padding: "13px",
              background: "rgba(34,211,238,0.1)",
              border: "1px solid rgba(34,211,238,0.3)",
              borderRadius: "1rem",
              color: "#22d3ee",
              fontWeight: 700,
              fontSize: "13px",
              textAlign: "center",
              textDecoration: "none",
            }}
          >
            🎛️ Venue Dashboard
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setDialog("request")}
            disabled={waiting}
            style={{
              padding: "11px",
              background:
                requestStatus === "APPROVED" ? "rgba(34,197,94,0.1)" : "rgba(34,211,238,0.1)",
              border: `1px solid ${requestStatus === "APPROVED" ? "rgba(34,197,94,0.35)" : "rgba(34,211,238,0.3)"}`,
              borderRadius: "1rem",
              color: requestStatus === "APPROVED" ? "#86efac" : "#22d3ee",
              fontWeight: 700,
              fontSize: "12px",
              cursor: waiting ? "default" : "pointer",
              opacity: waiting ? 0.8 : 1,
            }}
          >
            {requestStatus ? REQUEST_STATUS[requestStatus] : "🎸 Request to Play"}
          </button>
        )}

        {!venue.hasManager &&
          (claimStatus === "PENDING" ? (
            <p
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: "12px",
                textAlign: "center",
                margin: 0,
              }}
            >
              🏷️ Your claim on this venue is waiting for review.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setDialog("claim")}
              style={{
                background: "none",
                border: "none",
                color: "rgba(255,255,255,0.6)",
                fontSize: "12px",
                cursor: "pointer",
                textDecoration: "underline",
                padding: 4,
              }}
            >
              🏷️ Run this venue? Claim it
            </button>
          ))}
      </div>

      <ClaimDialog
        venue={venue}
        email={email}
        open={dialog === "claim"}
        onClose={() => setDialog(null)}
      />
      <RequestDialog venue={venue} open={dialog === "request"} onClose={() => setDialog(null)} />
      <ApplyDialog slot={applying} onClose={() => setApplying(null)} />
    </>
  );
}

/** Admins: put a hidden venue back, hide it, and set or remove its manager. */
export function AdminVenueTools({
  venue,
}: {
  venue: { id: string; hidden: boolean; hasManager: boolean };
}) {
  const [setHidden, { loading: hiding }] = useMutation(SET_VENUE_HIDDEN);
  const [setManager, { loading: saving }] = useMutation(SET_VENUE_MANAGER);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const run = async (work: () => Promise<unknown>, success: string) => {
    setMessage(null);
    try {
      await work();
      setMessage({ text: success, ok: true });
    } catch (err) {
      setMessage({ text: errorMessage(err), ok: false });
    }
  };

  return (
    <div
      style={{
        marginTop: 10,
        background: "rgba(168,85,247,0.06)",
        border: "1px solid rgba(168,85,247,0.3)",
        borderRadius: "1rem",
        padding: "14px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <h3
        style={{
          color: "#d8b4fe",
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.1em",
          margin: 0,
        }}
      >
        ADMIN
      </h3>
      <button
        type="button"
        disabled={hiding}
        onClick={() =>
          run(
            () => setHidden({ variables: { venueId: venue.id, hidden: !venue.hidden } }),
            venue.hidden ? "Back on the map." : "Taken off the map.",
          )
        }
        className={`bf-button ${venue.hidden ? "bf-button-primary" : "bf-button-outlined"}`}
      >
        {venue.hidden ? "Put Back on Map" : "Hide From Map"}
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => setManager({ variables: { venueId: venue.id, email: email.trim() } }),
            "Manager set.",
          );
        }}
        style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        <label htmlFor="admin-manager" style={{ position: "absolute", left: -9999 }}>
          Manager&apos;s Account Email
        </label>
        <input
          id="admin-manager"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Manager's account email"
          style={{ ...inputStyle, flex: "1 1 180px", width: "auto" }}
        />
        <button
          type="submit"
          className="bf-button bf-button-primary"
          disabled={saving || !email.trim()}
        >
          Set Manager
        </button>
      </form>
      {venue.hasManager && (
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            run(
              () => setManager({ variables: { venueId: venue.id, email: null } }),
              "Manager removed.",
            )
          }
          className="bf-button bf-button-outlined"
        >
          Remove Manager
        </button>
      )}
      {message && (
        <p
          role="status"
          style={{ color: message.ok ? "#86efac" : "#fca5a5", fontSize: "12px", margin: 0 }}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
