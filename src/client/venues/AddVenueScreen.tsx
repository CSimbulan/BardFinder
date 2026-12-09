"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { MY_SUBMISSIONS_QUERY, SUBMIT_VENUE } from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import {
  ADD_VENUE_TYPES,
  firstProblem,
  hasEventDate,
  isSecureType,
  submissionParts,
  venueDetailsError,
  venueSubmissionSchema,
  type VenueSubmissionInput,
} from "@/lib/venue-forms";
import {
  cardStyle,
  Checkbox,
  ErrorNote,
  Field,
  gradientButton,
  inputStyle,
  labelStyle,
  sectionTitle,
  StatusPill,
} from "./form-ui";

// Add Venue, ported from the old app's page: pick the kind of place, fill in the details and pin
// it on the map, confirm, and it waits for an admin. Pop-ups and house shows need a public link
// and two more confirmations. Below the first step, the player's earlier submissions and how
// they went.

const PinPicker = dynamic(() => import("./PinPicker"), {
  ssr: false,
  loading: () => <div style={{ height: 220, borderRadius: "0.75rem", background: "#0a0a1e" }} />,
});

type Form = {
  venueType: string;
  name: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  eventDate: string;
  capacity: string;
  phone: string;
  website: string;
  instagram: string;
  facebook: string;
  socialLink: string;
  confirmAccurate: boolean;
  confirmAdult: boolean;
  confirmPermission: boolean;
};

const emptyForm = (): Form => ({
  venueType: "",
  name: "",
  description: "",
  address: "",
  latitude: null,
  longitude: null,
  eventDate: "",
  capacity: "",
  phone: "",
  website: "",
  instagram: "",
  facebook: "",
  socialLink: "",
  confirmAccurate: false,
  confirmAdult: false,
  confirmPermission: false,
});

const toInput = (form: Form): VenueSubmissionInput => ({
  ...form,
  eventDate: hasEventDate(form.venueType) ? form.eventDate || null : null,
  capacity:
    hasEventDate(form.venueType) && form.capacity.trim() ? Number(form.capacity.trim()) : null,
});

const typeOf = (value: string) => ADD_VENUE_TYPES.find((t) => t.value === value);

const NAME_PLACEHOLDER: Record<string, string> = {
  house_show: "e.g. The Basement Sessions",
  popup: "e.g. Queen West Summer Pop-Up",
  busker_spot: "e.g. Kensington Morning Sessions",
};
const DESCRIPTION_PLACEHOLDER: Record<string, string> = {
  house_show:
    "e.g. Monthly basement show, all ages, BYOB, intimate punk/indie vibe. Max 40 people.",
  popup: "e.g. One-night outdoor pop-up in Trinity Bellwoods. Food trucks, 3 bands, free entry.",
  busker_spot: "e.g. Acoustic sets every Saturday morning at the corner of Augusta & Baldwin.",
};
const ADDRESS_PLACEHOLDER: Record<string, string> = {
  house_show: "General area only e.g. Ossington & Dundas, Toronto",
  outdoor_space: "e.g. Trinity Bellwoods Park, Toronto",
  popup: "e.g. Trinity Bellwoods Park, Toronto",
};

export function AddVenueScreen({ canSubmit: verified }: { canSubmit: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const { data: mine } = useQuery(MY_SUBMISSIONS_QUERY);
  const [submitVenue, { loading }] = useMutation(SUBMIT_VENUE, {
    refetchQueries: [MY_SUBMISSIONS_QUERY],
  });

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const type = typeOf(form.venueType);
  const secure = isSecureType(form.venueType);
  const pin: [number, number] | null =
    form.latitude !== null && form.longitude !== null ? [form.latitude, form.longitude] : null;

  const canProceed = form.name.trim().length > 0 && form.description.trim().length > 0;
  const canSubmit =
    form.confirmAccurate &&
    (!secure || (form.confirmAdult && form.confirmPermission && form.socialLink.trim().length > 0));

  const go = (next: number) => {
    setError(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setError("Could not detect location. Tap the map to place the pin instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setForm((f) => ({ ...f, latitude: p.coords.latitude, longitude: p.coords.longitude }));
        setLocating(false);
      },
      () => {
        setError("Could not detect location. Tap the map to place the pin instead.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };

  const next = () => {
    const problem = venueDetailsError(toInput(form));
    if (problem) {
      setError(problem);
      soundError();
      return;
    }
    go(2);
  };

  const submit = async () => {
    const problem = firstProblem(venueSubmissionSchema(), submissionParts(toInput(form)));
    if (problem) {
      setError(problem);
      soundError();
      return;
    }
    setError(null);
    try {
      await submitVenue({ variables: { input: toInput(form) } });
      soundBuy();
      go(3);
    } catch (err) {
      setError(errorMessage(err));
      soundError();
    }
  };

  const submissions = mine?.mySubmissions ?? [];

  return (
    <>
      <PageHeader
        title="📍 Add Venue"
        onBack={step > 0 && step < 3 ? () => go(step - 1) : undefined}
      />
      <div style={{ padding: "1rem 1rem 6rem", maxWidth: 560, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <h1
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "1.8rem",
            }}
          >
            📍 Add Your Venue
          </h1>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px" }}>
            Bars, parks, pop-ups, house shows — all welcome
          </p>
        </div>

        {/* Step indicator */}
        {step < 3 && (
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
            {["Type", "Details", "Verify"].map((s, i) => (
              <Fragment key={s}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    fontWeight: 800,
                    fontSize: "12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "white",
                    background:
                      step >= i
                        ? "linear-gradient(135deg,#0891b2,#2563eb)"
                        : "rgba(255,255,255,0.1)",
                    border: `2px solid ${step >= i ? "#22d3ee" : "rgba(255,255,255,0.15)"}`,
                  }}
                >
                  {i + 1}
                </div>
                {i < 2 && (
                  <div
                    style={{
                      width: 40,
                      height: 2,
                      background: step > i ? "#22d3ee" : "rgba(255,255,255,0.1)",
                      borderRadius: 2,
                    }}
                  />
                )}
              </Fragment>
            ))}
          </div>
        )}

        {!verified && step < 3 && (
          <ErrorNote>Confirm your email to add venues. The link is in your inbox.</ErrorNote>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}

        {/* Step 1: Type */}
        {step === 0 && (
          <>
            <div style={cardStyle}>
              <h2 style={{ ...sectionTitle, fontSize: "1.1rem" }}>What kind of space is it?</h2>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", marginBottom: 16 }}>
                Pick the type that best describes your venue
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {ADD_VENUE_TYPES.map((t) => {
                  const [icon, ...words] = t.label.split(" ");
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        set("venueType", t.value);
                        go(1);
                      }}
                      style={{
                        padding: "12px 16px",
                        textAlign: "left",
                        cursor: "pointer",
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: "0.75rem",
                        color: "white",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <span aria-hidden style={{ fontSize: "1.4rem", flexShrink: 0 }}>
                        {icon}
                      </span>
                      <span style={{ flex: 1 }}>
                        <span style={{ display: "block", fontWeight: 700, fontSize: "14px" }}>
                          {words.join(" ")}
                        </span>
                        <span
                          style={{
                            display: "block",
                            fontSize: "12px",
                            color: "rgba(255,255,255,0.5)",
                          }}
                        >
                          {t.desc}
                        </span>
                      </span>
                      {t.secure && (
                        <span
                          style={{
                            background: "rgba(251,191,36,0.15)",
                            border: "1px solid rgba(251,191,36,0.3)",
                            borderRadius: 999,
                            padding: "2px 8px",
                            fontSize: "10px",
                            color: "#fbbf24",
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                          }}
                        >
                          ID required
                        </span>
                      )}
                      <span aria-hidden style={{ color: "#22d3ee", fontSize: "14px" }}>
                        →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {submissions.length > 0 && (
              <div style={cardStyle}>
                <h2 style={sectionTitle}>Your Submissions</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                  {submissions.map((s) => (
                    <div
                      key={s.id}
                      style={{
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: "0.75rem",
                        padding: "10px 14px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                        }}
                      >
                        {s.venueId ? (
                          <Link
                            href={`/venue/${s.venueId}`}
                            style={{ color: "white", fontWeight: 700, fontSize: "14px" }}
                          >
                            {s.name}
                          </Link>
                        ) : (
                          <span style={{ color: "white", fontWeight: 700, fontSize: "14px" }}>
                            {s.name}
                          </span>
                        )}
                        <StatusPill status={s.status} />
                      </div>
                      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "12px", margin: 0 }}>
                        {typeOf(s.venueType)?.label} · {s.address}
                      </p>
                      {s.reviewNote && (
                        <p style={{ color: "#fca5a5", fontSize: "12px", margin: "4px 0 0" }}>
                          {s.reviewNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Step 2: Details */}
        {step === 1 && (
          <div>
            {secure && (
              <div
                style={{
                  background: "rgba(251,191,36,0.08)",
                  border: "1px solid rgba(251,191,36,0.25)",
                  borderRadius: "1rem",
                  padding: "12px 16px",
                  marginBottom: 14,
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                <span aria-hidden style={{ fontSize: "1.2rem", flexShrink: 0 }}>
                  🔒
                </span>
                <div>
                  <p
                    style={{
                      color: "#fbbf24",
                      fontWeight: 700,
                      margin: "0 0 2px",
                      fontSize: "13px",
                    }}
                  >
                    Enhanced verification required
                  </p>
                  <p
                    style={{
                      color: "rgba(255,255,255,0.5)",
                      fontSize: "12px",
                      margin: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    House shows and pop-ups require a social media link and identity confirmation
                    before going live on the map. This keeps the community safe.
                  </p>
                </div>
              </div>
            )}

            <div style={cardStyle}>
              <h2 style={{ ...sectionTitle, fontSize: "1.1rem", marginBottom: 20 }}>
                {type?.label} Details
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <Field id="venue-name" label="VENUE / EVENT NAME *">
                  <input
                    id="venue-name"
                    style={inputStyle}
                    value={form.name}
                    maxLength={60}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder={NAME_PLACEHOLDER[form.venueType] ?? "e.g. The Rusty Anchor"}
                  />
                </Field>
                <Field id="venue-description" label="DESCRIPTION *">
                  <textarea
                    id="venue-description"
                    style={{ ...inputStyle, minHeight: 90, resize: "vertical" }}
                    value={form.description}
                    maxLength={500}
                    onChange={(e) => set("description", e.target.value)}
                    placeholder={
                      DESCRIPTION_PLACEHOLDER[form.venueType] ??
                      "Tell people what makes this place special for live music..."
                    }
                  />
                </Field>
                <Field
                  id="venue-address"
                  label="ADDRESS *"
                  hint={
                    form.venueType === "house_show"
                      ? "🔒 Exact address won't be shown publicly — only the neighbourhood pin"
                      : undefined
                  }
                >
                  <input
                    id="venue-address"
                    style={inputStyle}
                    value={form.address}
                    maxLength={120}
                    onChange={(e) => set("address", e.target.value)}
                    placeholder={
                      ADDRESS_PLACEHOLDER[form.venueType] ?? "e.g. 123 Queen St W, Toronto, ON"
                    }
                  />
                </Field>

                <div>
                  <span style={labelStyle}>LOCATION ON THE MAP *</span>
                  <button
                    type="button"
                    onClick={locate}
                    disabled={locating}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      marginBottom: 8,
                      background: pin ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.04)",
                      border: `1px solid ${pin ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.1)"}`,
                      borderRadius: "0.75rem",
                      color: pin ? "#86efac" : "rgba(255,255,255,0.65)",
                      fontWeight: 700,
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    📍{" "}
                    {locating
                      ? "Detecting..."
                      : pin
                        ? `Location pinned! (${pin[0].toFixed(4)}, ${pin[1].toFixed(4)})`
                        : "Pin my exact location (stand at the venue)"}
                  </button>
                  <PinPicker
                    pin={pin}
                    onPick={(latitude, longitude) =>
                      setForm((f) => ({ ...f, latitude, longitude }))
                    }
                  />
                  <p
                    style={{ color: "rgba(255,255,255,0.45)", fontSize: "11px", margin: "4px 0 0" }}
                  >
                    Or tap the map where it is. Drag the pin to move it. Map © Stadia Maps ©
                    OpenMapTiles © OpenStreetMap
                  </p>
                </div>

                {hasEventDate(form.venueType) && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <Field id="venue-date" label="EVENT DATE *">
                      <input
                        id="venue-date"
                        type="date"
                        style={inputStyle}
                        value={form.eventDate}
                        onChange={(e) => set("eventDate", e.target.value)}
                      />
                    </Field>
                    <Field id="venue-capacity" label="MAX CAPACITY">
                      <input
                        id="venue-capacity"
                        type="number"
                        min={1}
                        inputMode="numeric"
                        style={inputStyle}
                        value={form.capacity}
                        onChange={(e) => set("capacity", e.target.value)}
                        placeholder="e.g. 50"
                      />
                    </Field>
                  </div>
                )}

                <Field id="venue-phone" label="PHONE (optional)">
                  <input
                    id="venue-phone"
                    type="tel"
                    style={inputStyle}
                    value={form.phone}
                    maxLength={30}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="(416) 555-0123"
                  />
                </Field>
                <Field id="venue-website" label="WEBSITE (optional)">
                  <input
                    id="venue-website"
                    type="url"
                    style={inputStyle}
                    value={form.website}
                    onChange={(e) => set("website", e.target.value)}
                    placeholder="https://yoursite.com"
                  />
                </Field>
                <Field id="venue-instagram" label="INSTAGRAM (optional)">
                  <input
                    id="venue-instagram"
                    style={inputStyle}
                    value={form.instagram}
                    onChange={(e) => set("instagram", e.target.value)}
                    placeholder="@yourhandle"
                  />
                </Field>
                <Field id="venue-facebook" label="FACEBOOK (optional)">
                  <input
                    id="venue-facebook"
                    type="url"
                    style={inputStyle}
                    value={form.facebook}
                    onChange={(e) => set("facebook", e.target.value)}
                    placeholder="https://facebook.com/yourpage"
                  />
                </Field>
              </div>

              <button
                type="button"
                onClick={next}
                style={{ ...gradientButton(canProceed), marginTop: 20 }}
              >
                Next: Verify & Submit →
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Verify */}
        {step === 2 && (
          <div>
            {secure && (
              <div style={cardStyle}>
                <h3 style={sectionTitle}>🔗 Social Media Verification</h3>
                <p
                  style={{
                    color: "rgba(255,255,255,0.5)",
                    fontSize: "13px",
                    marginBottom: 14,
                    lineHeight: 1.5,
                  }}
                >
                  Paste a link to your Instagram post, Facebook event, or any public page that shows
                  this event is real. We&apos;ll review it before approving.
                </p>
                <Field
                  id="venue-social"
                  label="SOCIAL MEDIA / EVENT LINK *"
                  hint="Must show the event name, date, and location. Private accounts won't be accepted."
                >
                  <input
                    id="venue-social"
                    type="url"
                    style={inputStyle}
                    value={form.socialLink}
                    onChange={(e) => set("socialLink", e.target.value)}
                    placeholder="e.g. https://instagram.com/p/abc123"
                  />
                </Field>
              </div>
            )}

            <div style={cardStyle}>
              <h3 style={sectionTitle}>✅ Confirm Before Submitting</h3>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", marginBottom: 14 }}>
                Please read and confirm each of the following:
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <Checkbox
                  checked={form.confirmAccurate}
                  onChange={(v) => set("confirmAccurate", v)}
                  label="All information I've provided is accurate and truthful"
                  sublabel="Fake or misleading submissions will result in a permanent ban from BardFinder"
                />
                {secure && (
                  <>
                    <Checkbox
                      checked={form.confirmAdult}
                      onChange={(v) => set("confirmAdult", v)}
                      label="I confirm I am 18 years of age or older"
                      sublabel="This confirmation is recorded with your account and the time, as a legal record"
                    />
                    <Checkbox
                      checked={form.confirmPermission}
                      onChange={(v) => set("confirmPermission", v)}
                      label="I have permission to host or list this event and take full legal responsibility"
                      sublabel={
                        form.venueType === "house_show"
                          ? "I am the host or have explicit permission from the property owner"
                          : "I am the organizer or have permission from the venue/property owner"
                      }
                    />
                  </>
                )}
              </div>
            </div>

            <div
              style={{
                background: "rgba(10,10,30,0.6)",
                border: "1px solid rgba(255,255,255,0.06)",
                borderRadius: "1rem",
                padding: "14px 16px",
                marginBottom: 14,
              }}
            >
              <p
                style={{
                  color: "rgba(255,255,255,0.5)",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                🔒{" "}
                <strong style={{ color: "rgba(255,255,255,0.65)" }}>
                  Your submission is recorded.
                </strong>{" "}
                We keep your account and the exact time of this submission as a record. This is
                never shown publicly.
              </p>
            </div>

            <div
              style={{
                background: "rgba(34,211,238,0.06)",
                border: "1px solid rgba(34,211,238,0.15)",
                borderRadius: "1rem",
                padding: "14px 16px",
                marginBottom: 14,
              }}
            >
              <p
                style={{
                  color: "rgba(255,255,255,0.5)",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                ⏱️{" "}
                {secure
                  ? "House shows and pop-ups are manually reviewed — usually within 24 hours. We'll check your social link and confirm the event is legitimate before approving."
                  : "An admin reviews every new venue — usually within a day."}
              </p>
            </div>

            <button
              type="button"
              onClick={submit}
              disabled={loading || !verified}
              style={gradientButton(canSubmit && verified && !loading)}
            >
              {loading ? "Submitting..." : "📍 Submit for Review"}
            </button>
          </div>
        )}

        {/* Done */}
        {step === 3 && (
          <div style={{ ...cardStyle, textAlign: "center" }}>
            <div aria-hidden style={{ fontSize: "3.5rem", marginBottom: 12 }}>
              🎉
            </div>
            <h2
              style={{
                color: "white",
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                marginBottom: 8,
                fontSize: "1.4rem",
              }}
            >
              Submitted!
            </h2>
            <p
              style={{
                color: "rgba(255,255,255,0.6)",
                fontSize: "13px",
                marginBottom: 6,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: "white" }}>{form.name}</strong> has been submitted for review.
            </p>
            <p
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: "13px",
                marginBottom: 20,
                lineHeight: 1.6,
              }}
            >
              {secure
                ? "We'll review your social media link and confirm the event details. You'll see it on the map within 24 hours if approved!"
                : "An admin will review it, usually within a day. Check back here to see how it went."}
            </p>
            <div
              style={{
                background: "rgba(34,211,238,0.08)",
                border: "1px solid rgba(34,211,238,0.2)",
                borderRadius: "0.75rem",
                padding: "10px 16px",
                marginBottom: 24,
                display: "inline-block",
              }}
            >
              <p style={{ color: "#22d3ee", fontWeight: 700, fontSize: "12px", margin: 0 }}>
                {type?.label} · {form.address}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                onClick={() => router.push("/")}
                style={{ ...gradientButton(true), fontSize: "14px" }}
              >
                🗺️ Back to Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm());
                  go(0);
                }}
                style={{
                  padding: "13px",
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 999,
                  color: "rgba(255,255,255,0.7)",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                + Submit Another Venue
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
