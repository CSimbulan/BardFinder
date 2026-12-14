"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useMapVenues } from "@/client/map/use-map-venues";
import { CREATE_EVENT, EVENT_QUERY, UPDATE_EVENT } from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { genreLabel } from "@/lib/character";
import {
  admissionOf,
  EVENT_DESCRIPTION_MAX,
  EVENT_GENRES,
  EVENT_TITLE_MAX,
  EVENT_URL_MAX,
  eventInputError,
  showDate,
  torontoClock,
  type Admission,
  type EventInput,
} from "@/lib/events";
import { isOneOff } from "@/lib/one-offs";
import { torontoDay } from "@/lib/toronto-time";
import { BandsEditor, bandRows } from "./BandsEditor";
import { forgetEventLists, priceText } from "./shared";

// Create Event, ported from the old app's CreateEvent page, and Edit Event, which uses the same
// form. There's no artist to type: bands are invited to the lineup once the show exists (one-offs
// also keep a typed band list, edited here and on the poster). A show
// at a venue someone else runs waits for that venue to say yes (an admin's, when nobody runs it).
// Pop-ups and house shows aren't offered: a one-off is one event, and its host's posted days are
// its shows. Editing one of those days keeps its spot and the one-off's price (shown, not asked).
// Times are real time pickers, in Toronto's time.

type Form = {
  title: string;
  venueId: string;
  venueName: string;
  date: string;
  startTime: string;
  doorsTime: string;
  endTime: string;
  admission: Admission;
  price: string;
  genre: string;
  ticketUrl: string;
  description: string;
  /** One-offs only (null otherwise): who plays, one row per band. */
  bands: string[] | null;
};

const emptyForm = (): Form => ({
  title: "",
  venueId: "",
  venueName: "",
  date: torontoDay(),
  startTime: "20:00",
  doorsTime: "19:00",
  endTime: "23:00",
  admission: "FREE",
  price: "",
  genre: "indie",
  ticketUrl: "",
  description: "",
  bands: null,
});

const toInput = (form: Form): EventInput => ({
  venueId: form.venueId,
  title: form.title,
  date: form.date,
  startTime: form.startTime,
  doorsTime: form.doorsTime || null,
  endTime: form.endTime,
  genre: form.genre,
  admission: form.admission,
  price: form.admission === "FREE" ? 0 : form.price.trim() === "" ? Number.NaN : Number(form.price),
  ticketUrl: form.ticketUrl || null,
  description: form.description || null,
  ...(form.bands ? { bands: form.bands.filter((b) => b.trim()) } : {}),
});

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: "0.75rem",
  border: "2px solid #241c2b",
  background: "#fbf4e3",
  color: "#241c2b",
  colorScheme: "dark",
  fontSize: "14px",
  outline: "none",
  boxSizing: "border-box",
};

const labelStyle: CSSProperties = {
  color: "#241c2b",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  marginBottom: 4,
  display: "block",
};

/** A field that's shown, not asked (a one-off's spot and price). */
const readOnlyStyle: CSSProperties = {
  ...inputStyle,
  background: "rgba(36,28,43,0.07)",
  borderStyle: "dashed",
};

const noteStyle: CSSProperties = { color: "#5d5163", fontSize: "12px", margin: "6px 0 0" };

const cardStyle: CSSProperties = {
  background: "rgba(251,244,227,0.85)",
  border: "2px solid #241c2b",
  borderRadius: "1.25rem",
  padding: "1.5rem",
};

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      {children}
    </div>
  );
}

/** Create Event. `canCreate` is false until the player's email is confirmed. */
export function CreateEventScreen({
  canCreate,
  venue = null,
}: {
  canCreate: boolean;
  /** A venue to start at (from ?venue=). */
  venue?: { id: string; name: string } | null;
}) {
  const router = useRouter();
  const [createEvent, { loading }] = useMutation(CREATE_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const [created, setCreated] = useState<{
    id: string;
    pending: boolean;
    venueName: string;
  } | null>(null);
  const step = created ? 2 : 1;

  return (
    <>
      <PageHeader title="Create Event" />
      <div style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <h1
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 900,
              color: "#241c2b",
              fontSize: "1.8rem",
            }}
          >
            Create Event
          </h1>
          <p style={{ color: "#5d5163", fontSize: "13px" }}>Set up your show</p>
        </div>

        {/* Step indicator */}
        <div
          aria-hidden
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            marginBottom: 24,
          }}
        >
          {[1, 2].map((s) => (
            <Fragment key={s}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: step >= s ? "#9cc6e6" : "rgba(36,28,43,0.1)",
                  border: `2px solid ${step >= s ? "#9cc6e6" : "rgba(36,28,43,0.2)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: "13px",
                  color: "#241c2b",
                }}
              >
                {s}
              </div>
              {s < 2 && (
                <div
                  style={{
                    width: 40,
                    height: 2,
                    background: step > s ? "#9cc6e6" : "rgba(36,28,43,0.1)",
                  }}
                />
              )}
            </Fragment>
          ))}
        </div>

        {created ? (
          <div style={{ ...cardStyle, padding: "2rem", textAlign: "center" }}>
            <div aria-hidden style={{ fontSize: "3rem", marginBottom: 12 }}>
              🎉
            </div>
            <h2
              style={{
                color: "#241c2b",
                fontFamily: "'Space Mono', monospace",
                fontWeight: 900,
                marginBottom: 8,
              }}
            >
              {created.pending ? "Request Sent!" : "Event Created!"}
            </h2>
            <p style={{ color: "#5d5163", fontSize: "13px", marginBottom: 24 }}>
              {created.pending
                ? `We asked ${created.venueName} to say yes. It goes on BardFinder when they do, and we'll tell you in your Inbox. Meanwhile, build your lineup.`
                : "Your event is live. Now invite bands to play."}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                onClick={() => router.push(`/event/${created.id}/lineup`)}
                style={{
                  padding: "12px",
                  background: "#b9a6e3",
                  border: "none",
                  borderRadius: 999,
                  color: "#241c2b",
                  fontWeight: 800,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Invite Bands
              </button>
              <button
                type="button"
                onClick={() => router.push(`/event/${created.id}`)}
                style={{
                  padding: "12px",
                  background: "#9cc6e6",
                  border: "none",
                  borderRadius: 999,
                  color: "#241c2b",
                  fontWeight: 800,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                View Event
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                style={{
                  padding: "12px",
                  background: "#fbf4e3",
                  border: "2px solid #241c2b",
                  borderRadius: 999,
                  color: "#241c2b",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Back to Map
              </button>
            </div>
          </div>
        ) : (
          <EventForm
            initial={
              venue ? { ...emptyForm(), venueId: venue.id, venueName: venue.name } : emptyForm()
            }
            submitLabel="Create Event →"
            busyLabel="Creating..."
            busy={loading}
            blocked={canCreate ? null : "Confirm your email to create events."}
            onSubmit={async (input) => {
              const { data } = await createEvent({ variables: { input } });
              if (data) {
                soundBuy();
                setCreated({
                  id: data.createEvent.id,
                  pending: data.createEvent.status === "PENDING",
                  venueName: data.createEvent.venue.name,
                });
                window.scrollTo({ top: 0 });
              }
            }}
          />
        )}
      </div>
    </>
  );
}

/** Edit Event: the same form, filled in. Only the event's creator gets here (others see Not Found). */
export function EditEventScreen({ id }: { id: string }) {
  const router = useRouter();
  const { data, loading } = useQuery(EVENT_QUERY, { variables: { id } });
  const [updateEvent, { loading: saving }] = useMutation(UPDATE_EVENT, {
    update: (cache) => forgetEventLists(cache),
  });
  const event = data?.event;

  let body: ReactNode;
  if (loading) {
    body = <div className="skeleton" style={{ height: 420, borderRadius: "1.25rem" }} />;
  } else if (!event || !event.canEdit) {
    body = <Message>Event not found.</Message>;
  } else if (event.status === "CANCELLED" || event.status === "HIDDEN") {
    body = <Message>This show can&apos;t be changed any more.</Message>;
  } else if (showDate(event.startsAt) < torontoDay()) {
    body = <Message>This show has already happened.</Message>;
  } else {
    const initial: Form = {
      title: event.title,
      venueId: event.venue.id,
      venueName: event.venue.name,
      date: showDate(event.startsAt),
      startTime: torontoClock(event.startsAt),
      doorsTime: event.doorsAt ? torontoClock(event.doorsAt) : "",
      endTime: event.endsAt ? torontoClock(event.endsAt) : "",
      // A one-off's price isn't changed here (the server keeps it), so it's sent as Free.
      admission: event.oneOff ? "FREE" : admissionOf(event.priceMinCents),
      price: !event.oneOff && event.priceMinCents ? String(event.priceMinCents / 100) : "",
      genre: event.genres[0] ?? "indie",
      ticketUrl: event.ticketUrl ?? "",
      description: event.description ?? "",
      bands: event.oneOff ? bandRows(event.bands) : null,
    };
    body = (
      <EventForm
        initial={initial}
        submitLabel="Save Changes"
        busyLabel="Saving..."
        busy={saving}
        blocked={null}
        oneOffPrice={event.oneOff ? priceText(event, "Free") : null}
        onSubmit={async (input) => {
          await updateEvent({ variables: { id, input } });
          soundBuy();
          router.push(`/event/${id}?saved=1`);
        }}
      />
    );
  }

  return (
    <>
      <PageHeader title="Edit Event" />
      <div style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>{body}</div>
    </>
  );
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div style={{ ...cardStyle, textAlign: "center" }}>
      <p style={{ color: "#5d5163", fontWeight: 700, margin: "0 0 16px" }}>{children}</p>
      <Link
        href="/discover?view=mine"
        style={{ color: "#2f6584", fontWeight: 700, fontSize: "13px" }}
      >
        Back to My Shows
      </Link>
    </div>
  );
}

function EventForm({
  initial,
  submitLabel,
  busyLabel,
  busy,
  blocked,
  oneOffPrice = null,
  onSubmit,
}: {
  initial: Form;
  submitLabel: string;
  busyLabel: string;
  busy: boolean;
  /** Why the form can't be sent (shown instead of sending), or null. */
  blocked: string | null;
  /** Editing a pop-up or house show: its price as people read it. Its spot and price are fixed. */
  oneOffPrice?: string | null;
  onSubmit: (input: EventInput) => Promise<void>;
}) {
  const [form, setForm] = useState<Form>(initial);
  const [error, setError] = useState<string | null>(blocked);
  const [errorCount, setErrorCount] = useState(0);
  const errorRef = useRef<HTMLDivElement>(null);
  // Bring each new problem into view (the button is at the bottom of a long form).
  useEffect(() => {
    if (errorCount > 0) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [errorCount]);
  const fail = (message: string) => {
    setError(message);
    setErrorCount((n) => n + 1);
    soundError();
  };
  const [venueSearch, setVenueSearch] = useState("");
  const [showVenueSuggestions, setShowVenueSuggestions] = useState(false);
  const { venues } = useMapVenues();

  const set = (changes: Partial<Form>) => setForm((f) => ({ ...f, ...changes }));
  const paid = form.admission === "PAID";

  const venueQuery = venueSearch.trim().toLowerCase();
  // Pop-ups and house shows are one-offs: nobody puts another show on there.
  const venueMatches = venueQuery
    ? (venues ?? [])
        .filter((v) => !isOneOff(v.venueType) && v.name.toLowerCase().includes(venueQuery))
        .sort(
          (a, b) =>
            Number(!a.name.toLowerCase().startsWith(venueQuery)) -
              Number(!b.name.toLowerCase().startsWith(venueQuery)) || a.name.localeCompare(b.name),
        )
    : [];

  const submit = async () => {
    if (blocked) return fail(blocked);
    const input = toInput(form);
    const problem = eventInputError(input);
    if (problem) return fail(problem);
    setError(null);
    try {
      await onSubmit(input);
    } catch (err) {
      fail(errorMessage(err));
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      style={cardStyle}
    >
      <h2
        style={{
          color: "#241c2b",
          fontFamily: "'Space Mono', monospace",
          fontWeight: 800,
          marginBottom: 20,
          fontSize: "1.1rem",
        }}
      >
        Event Details
      </h2>

      {error && (
        <div
          ref={errorRef}
          role="alert"
          style={{
            background: "rgba(242,178,166,0.2)",
            border: "2px solid #241c2b",
            borderRadius: 8,
            padding: "8px 12px",
            color: "#a83a2a",
            fontSize: "13px",
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Field id="event-title" label="EVENT NAME *">
          <input
            id="event-title"
            style={inputStyle}
            placeholder="e.g. Queen West Punk Night"
            maxLength={EVENT_TITLE_MAX}
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>

        <Field id="event-venue" label="VENUE NAME *">
          {oneOffPrice !== null ? (
            <>
              <input
                id="event-venue"
                style={readOnlyStyle}
                value={form.venueName}
                readOnly
                aria-describedby="event-venue-note"
              />
              <p id="event-venue-note" style={noteStyle}>
                A pop-up or house show stays where it was posted.
              </p>
            </>
          ) : (
            /* Venue autocomplete */
            <div style={{ position: "relative" }}>
              <input
                id="event-venue"
                style={inputStyle}
                placeholder="Search venues..."
                autoComplete="off"
                role="combobox"
                aria-expanded={showVenueSuggestions && venueSearch.length > 0}
                aria-controls="event-venue-list"
                value={venueSearch || form.venueName}
                onChange={(e) => {
                  setVenueSearch(e.target.value);
                  set({ venueName: e.target.value, venueId: "" });
                  setShowVenueSuggestions(true);
                }}
                onFocus={() => setShowVenueSuggestions(true)}
                onBlur={() => setTimeout(() => setShowVenueSuggestions(false), 200)}
              />
              {showVenueSuggestions && venueSearch.length > 0 && (
                <div
                  id="event-venue-list"
                  role="listbox"
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    background: "rgba(251,244,227,0.98)",
                    border: "2px solid #241c2b",
                    borderRadius: "0.875rem",
                    zIndex: 100,
                    maxHeight: 200,
                    overflowY: "auto",
                    marginTop: 4,
                    boxShadow: "0 8px 24px rgba(251,244,227,0.5)",
                  }}
                >
                  {venueMatches.slice(0, 6).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      role="option"
                      aria-selected={form.venueId === v.id}
                      // Keep focus in the box, so it doesn't close before the click lands.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        set({ venueId: v.id, venueName: v.name });
                        setVenueSearch(v.name);
                        setShowVenueSuggestions(false);
                      }}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        background: "none",
                        border: "none",
                        color: "#241c2b",
                        textAlign: "left",
                        cursor: "pointer",
                        fontSize: "13px",
                        borderBottom: "2px solid #241c2b",
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                      }}
                    >
                      <span style={{ fontWeight: 700 }}>{v.name}</span>
                      {v.address && (
                        <span style={{ color: "#5d5163", fontSize: "11px" }}>{v.address}</span>
                      )}
                    </button>
                  ))}
                  {venueMatches.length === 0 && (
                    <div
                      style={{
                        padding: "12px 14px",
                        color: "#5d5163",
                        fontSize: "13px",
                      }}
                    >
                      {venues ? "No venues found" : "Loading venues"}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Field>

        {/* Side by side, or stacked on phones (the date needs about 150px) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: 12,
          }}
        >
          <Field id="event-date" label="DATE *">
            <input
              id="event-date"
              type="date"
              style={inputStyle}
              min={torontoDay()}
              value={form.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </Field>
          {oneOffPrice !== null ? (
            <Field id="event-admission" label="PRICE">
              <input
                id="event-admission"
                style={readOnlyStyle}
                value={oneOffPrice || "Not set"}
                readOnly
                aria-describedby="event-admission-note"
              />
            </Field>
          ) : (
            <Field id="event-admission" label="ADMISSION *">
              <select
                id="event-admission"
                style={inputStyle}
                value={form.admission}
                onChange={(e) => set({ admission: e.target.value as Admission })}
              >
                <option value="FREE" style={{ background: "#fbf4e3" }}>
                  Free
                </option>
                <option value="PAID" style={{ background: "#fbf4e3" }}>
                  Paid
                </option>
              </select>
            </Field>
          )}
        </div>
        {oneOffPrice !== null && (
          <p id="event-admission-note" style={{ ...noteStyle, marginTop: -6 }}>
            Set when this one-off was posted. It can&apos;t be changed here.
          </p>
        )}

        {oneOffPrice === null && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              opacity: paid ? 1 : 0.45,
            }}
          >
            <Field id="event-price" label={paid ? "TICKET PRICE *" : "TICKET PRICE"}>
              <input
                id="event-price"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                style={inputStyle}
                placeholder={paid ? "$" : "Free"}
                disabled={!paid}
                value={paid ? form.price : ""}
                onChange={(e) => set({ price: e.target.value })}
              />
            </Field>
            <Field id="event-tickets" label={paid ? "TICKET LINK *" : "TICKET LINK"}>
              <input
                id="event-tickets"
                type="url"
                inputMode="url"
                style={inputStyle}
                placeholder="https://"
                maxLength={EVENT_URL_MAX}
                disabled={!paid}
                value={paid ? form.ticketUrl : ""}
                onChange={(e) => set({ ticketUrl: e.target.value })}
              />
            </Field>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field id="event-doors" label="DOORS OPEN">
            <input
              id="event-doors"
              type="time"
              style={inputStyle}
              value={form.doorsTime}
              onChange={(e) => set({ doorsTime: e.target.value })}
            />
          </Field>
          <Field id="event-start" label="SHOW STARTS *">
            <input
              id="event-start"
              type="time"
              style={inputStyle}
              value={form.startTime}
              onChange={(e) => set({ startTime: e.target.value })}
            />
          </Field>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field id="event-end" label="SHOW ENDS *">
            <input
              id="event-end"
              type="time"
              style={inputStyle}
              value={form.endTime}
              onChange={(e) => set({ endTime: e.target.value })}
            />
          </Field>
          <Field id="event-genre" label="MAIN GENRE">
            <select
              id="event-genre"
              style={{ ...inputStyle, textTransform: "capitalize" }}
              value={form.genre}
              onChange={(e) => set({ genre: e.target.value })}
            >
              {EVENT_GENRES.map((g) => (
                <option key={g} value={g} style={{ background: "#fbf4e3" }}>
                  {genreLabel(g)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="event-description" label="DESCRIPTION">
          <textarea
            id="event-description"
            style={{ ...inputStyle, minHeight: 80, resize: "vertical" }}
            placeholder="Tell people about the night..."
            maxLength={EVENT_DESCRIPTION_MAX}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>

        {form.bands && (
          <fieldset style={{ border: "none", padding: 0, margin: 0, minWidth: 0 }}>
            <legend style={labelStyle}>BANDS</legend>
            <BandsEditor
              bands={form.bands}
              onChange={(bands) => set({ bands })}
              idPrefix="event-band"
            />
          </fieldset>
        )}
      </div>

      <button
        type="submit"
        disabled={busy}
        style={{
          marginTop: 20,
          width: "100%",
          padding: "12px",
          background: "#9cc6e6",
          border: "none",
          borderRadius: 999,
          color: "#241c2b",
          fontWeight: 800,
          fontSize: "15px",
          cursor: busy ? "not-allowed" : "pointer",
          fontFamily: "'Space Mono', monospace",
          opacity: busy ? 0.7 : 1,
        }}
      >
        {busy ? busyLabel : submitLabel}
      </button>
    </form>
  );
}
