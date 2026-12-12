"use client";

import { useApolloClient, useMutation, useQuery } from "@apollo/client/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import {
  MY_HOST_SPOTS_QUERY,
  MY_SUBMISSIONS_QUERY,
  PLACE_AT_QUERY,
  PLACE_SEARCH_QUERY,
  SUBMIT_VENUE,
} from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { distanceText, metresBetween, type Place, PIN_MATCH_METRES } from "@/lib/places";
import {
  ADD_VENUE_TYPES,
  firstIssue,
  hasEventDate,
  isSecureType,
  submissionParts,
  venueDetailsError,
  venueSubmissionSchema,
  type Problem,
  type VenueSubmissionInput,
} from "@/lib/venue-forms";
import { AddressField } from "./AddressField";
import { isOneOff } from "@/lib/one-offs";
import { emptyShowForm, OneOffShowFields, SHOW_FIELD_IDS, type ShowForm } from "./OneOffShowFields";
import {
  cardStyle,
  Checkbox,
  ErrorNote,
  Field,
  FieldError,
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
  loading: () => <div style={{ height: 220, borderRadius: "0.75rem", background: "#fbf4e3" }} />,
});

type Form = {
  venueType: string;
  name: string;
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  show: ShowForm;
  /** A spot the host ran a show at before, picked from "Use my last spot". */
  reuseVenueId: string | null;
  phone: string;
  website: string;
  instagram: string;
  facebook: string;
  socialLink: string;
  confirmAccurate: boolean;
  confirmAdult: boolean;
  confirmPermission: boolean;
  confirmHouseRules: boolean;
};

const emptyForm = (): Form => ({
  venueType: "",
  name: "",
  description: "",
  address: "",
  latitude: null,
  longitude: null,
  show: emptyShowForm(),
  reuseVenueId: null,
  phone: "",
  website: "",
  instagram: "",
  facebook: "",
  socialLink: "",
  confirmAccurate: false,
  confirmAdult: false,
  confirmPermission: false,
  confirmHouseRules: false,
});

const toInput = ({ show, reuseVenueId, ...form }: Form): VenueSubmissionInput => {
  if (!hasEventDate(form.venueType)) {
    return { ...form, eventDate: null, capacity: null };
  }
  const days = Object.entries(show.lineup).filter(([, bands]) => bands.trim());
  return {
    ...form,
    eventDate: show.eventDate || null,
    endDate: show.endDate || null,
    capacity: show.capacity.trim() ? Number(show.capacity.trim()) : null,
    startTime: show.startTime || null,
    endTime: show.endTime || null,
    genre: show.genre || null,
    admission: show.admission || null,
    cover: show.admission === "COVER" && show.cover.trim() ? Number(show.cover) : null,
    ageLimit: show.ageLimit || null,
    lineup: days.map(([day, bands]) => ({ day, bands })),
    rainPlan: form.venueType === "popup" ? show.rainPlan || null : null,
    rainNote: form.venueType === "popup" ? show.rainNote || null : null,
    access: Object.values(show.access).some(Boolean) ? show.access : null,
    directions: show.directions || null,
    reuseVenueId,
  };
};

/** The half-filled form is kept on this device, so leaving the page doesn't lose it. */
const DRAFT_KEY = "bardfinder:add-venue-draft";

function loadDraft(): Form | null {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Partial<Form> | null;
    if (!saved || typeof saved !== "object" || !saved.venueType) return null;
    return { ...emptyForm(), ...saved, show: { ...emptyShowForm(), ...saved.show } };
  } catch {
    return null;
  }
}

const typeOf = (value: string) => ADD_VENUE_TYPES.find((t) => t.value === value);

/** Where each form field is, so a problem can show under it and take the focus there. */
const FIELD_IDS: Record<string, string> = {
  name: "venue-name",
  description: "venue-description",
  address: "venue-address",
  latitude: "venue-pin",
  longitude: "venue-pin",
  ...SHOW_FIELD_IDS,
  phone: "venue-phone",
  website: "venue-website",
  instagram: "venue-instagram",
  facebook: "venue-facebook",
  socialLink: "venue-social",
};

/** Where the address came from: typed by hand, a picked suggestion, or filled in from the pin. */
type AddressFrom = "typed" | "picked" | "pin";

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
  const [fieldProblem, setFieldProblem] = useState<Problem | null>(null);
  const [addressFrom, setAddressFrom] = useState<AddressFrom>("typed");
  const [pinNote, setPinNote] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [locating, setLocating] = useState(false);
  const client = useApolloClient();
  const pinAsk = useRef(0);
  const { data: mine } = useQuery(MY_SUBMISSIONS_QUERY);
  const { data: spots } = useQuery(MY_HOST_SPOTS_QUERY);
  const [draftFound, setDraftFound] = useState(false);
  /** What came back once it's sent: the show link, and whether it went live right away. */
  const [sent, setSent] = useState<{ showCode: string | null; live: boolean } | null>(null);

  // Pick up where they left off (once, after the page loads on this device).
  // (After the first paint: the server can't see this device's draft.)
  useEffect(() => {
    const draft = loadDraft();
    if (!draft) return;
    const restore = window.setTimeout(() => {
      setForm(draft);
      setDraftFound(true);
      setStep(1);
    });
    return () => window.clearTimeout(restore);
  }, []);
  // Keep the draft as they type; it's cleared once it's sent.
  useEffect(() => {
    if (step === 3 || !form.venueType) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Private mode or full: the form still works, it just isn't kept.
    }
  }, [form, step]);
  const startOver = () => {
    localStorage.removeItem(DRAFT_KEY);
    setForm(emptyForm());
    setDraftFound(false);
    go(0);
  };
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
  const oneOff = isOneOff(form.venueType);
  const setShow = (patch: Partial<ShowForm>) =>
    setForm((f) => ({ ...f, show: { ...f.show, ...patch } }));
  const canSubmit =
    form.confirmAccurate &&
    (!secure ||
      (form.confirmAdult && form.confirmPermission && form.socialLink.trim().length > 0)) &&
    (!oneOff || form.confirmHouseRules);
  const mySpots = (spots?.myHostSpots ?? []).filter((v) => v.venueType === form.venueType);

  const go = (next: number) => {
    setError(null);
    setFieldProblem(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  /** The problem under a field, if it's that field's. */
  const problemAt = (...fields: string[]) =>
    fieldProblem?.field && fields.includes(fieldProblem.field) ? fieldProblem.message : null;

  /** Show a problem: under its field (and focus it) when it has one, else at the top. */
  const show = (problem: Problem) => {
    soundError();
    const id = problem.field ? FIELD_IDS[problem.field] : undefined;
    if (!id) {
      setFieldProblem(null);
      setError(problem.message);
      window.scrollTo({ top: 0 });
      return;
    }
    setError(null);
    setFieldProblem(problem);
    window.setTimeout(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
  };

  const general = form.venueType === "house_show";

  /** A pin placed on the map or by GPS: the address follows it. */
  const placePin = (latitude: number, longitude: number) => {
    setForm((f) => ({ ...f, latitude, longitude, reuseVenueId: null }));
    setFieldProblem(null);
    const ask = ++pinAsk.current;
    void client
      .query({ query: PLACE_AT_QUERY, variables: { latitude, longitude, general } })
      .then(({ data }) => {
        const label = data?.placeAt?.label;
        if (ask !== pinAsk.current || !label) return;
        setForm((f) => ({ ...f, address: label }));
        setAddressFrom("pin");
        setPinNote("Address updated to match your pin.");
      })
      .catch(() => {});
  };

  /** A suggestion picked from the address box: it sets both the address and the pin. */
  const pickPlace = (place: Place) => {
    pinAsk.current++;
    setForm((f) => ({
      ...f,
      address: place.label,
      latitude: place.latitude,
      longitude: place.longitude,
      reuseVenueId: null,
    }));
    setAddressFrom("picked");
    setPinNote(null);
    setFieldProblem(null);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setError("Could not detect location. Tap the map to place the pin instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        placePin(p.coords.latitude, p.coords.longitude);
        setLocating(false);
      },
      () => {
        setError("Could not detect location. Tap the map to place the pin instead.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };

  /** The first place the search finds for the typed address, or null (or offline). */
  const findAddress = async (): Promise<Place | null> => {
    try {
      const { data } = await client.query({
        query: PLACE_SEARCH_QUERY,
        variables: { text: form.address.trim(), general },
      });
      return data?.placeSearch[0] ?? null;
    } catch {
      return null;
    }
  };

  const next = async () => {
    // A typed address with no pin yet: put the pin there, and let them check it.
    if (!pin && addressFrom === "typed" && form.address.trim()) {
      setChecking(true);
      const found = await findAddress();
      setChecking(false);
      if (found) {
        setForm((f) => ({ ...f, latitude: found.latitude, longitude: found.longitude }));
        setPinNote("We put the pin at this address. Check it's right, then tap Next.");
        show({ message: "Check the pin is in the right spot, then tap Next.", field: "latitude" });
        return;
      }
    }
    const problem = venueDetailsError(toInput(form));
    if (problem) {
      show(problem);
      return;
    }
    // A typed address and a pin far apart: one of them is wrong.
    if (pin && addressFrom === "typed") {
      setChecking(true);
      const found = await findAddress();
      setChecking(false);
      if (found) {
        const metres = metresBetween(pin, [found.latitude, found.longitude]);
        if (metres > PIN_MATCH_METRES) {
          show({
            message: `Your pin is ${distanceText(metres)} from this address. Pick a suggestion or move the pin.`,
            field: "address",
          });
          return;
        }
      }
    }
    go(2);
  };

  const submit = async () => {
    const problem = firstIssue(venueSubmissionSchema(), submissionParts(toInput(form)));
    if (problem) {
      show(problem.field === "socialLink" ? problem : { ...problem, field: null });
      return;
    }
    setError(null);
    setFieldProblem(null);
    try {
      const { data } = await submitVenue({ variables: { input: toInput(form) } });
      setSent(
        data
          ? {
              showCode: data.submitVenue.showCode ?? null,
              live: data.submitVenue.status === "APPROVED",
            }
          : null,
      );
      localStorage.removeItem(DRAFT_KEY);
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
        title="Add Venue"
        onBack={step > 0 && step < 3 ? () => go(step - 1) : undefined}
      />
      <div style={{ padding: "1rem 1rem 6rem", maxWidth: 560, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <h1
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 900,
              color: "#241c2b",
              fontSize: "1.8rem",
            }}
          >
            Add Your Venue
          </h1>
          <p style={{ color: "#5d5163", fontSize: "13px" }}>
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
                    color: "#241c2b",
                    background: step >= i ? "#9cc6e6" : "rgba(36,28,43,0.1)",
                    border: `2px solid ${step >= i ? "#9cc6e6" : "rgba(36,28,43,0.15)"}`,
                  }}
                >
                  {i + 1}
                </div>
                {i < 2 && (
                  <div
                    style={{
                      width: 40,
                      height: 2,
                      background: step > i ? "#9cc6e6" : "rgba(36,28,43,0.1)",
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
              <p style={{ color: "#5d5163", fontSize: "13px", marginBottom: 16 }}>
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
                        background: "#fbf4e3",
                        border: "2px solid #241c2b",
                        borderRadius: "0.75rem",
                        color: "#241c2b",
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
                            color: "#5d5163",
                          }}
                        >
                          {t.desc}
                        </span>
                      </span>
                      {t.secure && (
                        <span
                          style={{
                            background: "rgba(242,209,132,0.15)",
                            border: "2px solid #241c2b",
                            borderRadius: 999,
                            padding: "2px 8px",
                            fontSize: "10px",
                            color: "#8a6410",
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                          }}
                        >
                          Checked first
                        </span>
                      )}
                      <span aria-hidden style={{ color: "#2f6584", fontSize: "14px" }}>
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
                        background: "#fbf4e3",
                        border: "2px solid #241c2b",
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
                            style={{ color: "#241c2b", fontWeight: 700, fontSize: "14px" }}
                          >
                            {s.name}
                          </Link>
                        ) : (
                          <span style={{ color: "#241c2b", fontWeight: 700, fontSize: "14px" }}>
                            {s.name}
                          </span>
                        )}
                        <StatusPill status={s.status} />
                      </div>
                      <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
                        {typeOf(s.venueType)?.label} · {s.address}
                      </p>
                      {s.reviewNote && (
                        <p style={{ color: "#a83a2a", fontSize: "12px", margin: "4px 0 0" }}>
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
            {draftFound && (
              <p style={{ color: "#5d5163", fontSize: "12px", margin: "0 0 12px" }}>
                ✏️ Picked up where you left off.{" "}
                <button
                  type="button"
                  onClick={startOver}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "#241c2b",
                    fontWeight: 700,
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  Start over
                </button>
              </p>
            )}
            {secure && (
              <div
                style={{
                  background: "rgba(242,209,132,0.08)",
                  border: "2px solid #241c2b",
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
                      color: "#8a6410",
                      fontWeight: 700,
                      margin: "0 0 2px",
                      fontSize: "13px",
                    }}
                  >
                    An admin checks it first
                  </p>
                  <p
                    style={{
                      color: "#5d5163",
                      fontSize: "12px",
                      margin: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    On the last step you&apos;ll paste a link to a public post about this event
                    (Instagram, Facebook or similar). An admin checks it before it goes on the map.
                    This keeps everyone safe.
                  </p>
                </div>
              </div>
            )}

            <div style={cardStyle}>
              <h2 style={{ ...sectionTitle, fontSize: "1.1rem", marginBottom: 20 }}>
                {type?.label} Details
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <Field id="venue-name" label="VENUE / EVENT NAME *" error={problemAt("name")}>
                  <input
                    id="venue-name"
                    aria-invalid={!!problemAt("name") || undefined}
                    style={inputStyle}
                    value={form.name}
                    maxLength={60}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder={NAME_PLACEHOLDER[form.venueType] ?? "e.g. The Rusty Anchor"}
                  />
                </Field>
                <Field
                  id="venue-description"
                  label="DESCRIPTION *"
                  error={problemAt("description")}
                >
                  <textarea
                    id="venue-description"
                    aria-invalid={!!problemAt("description") || undefined}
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
                  error={problemAt("address")}
                  hint={
                    pinNote ??
                    (general
                      ? "Exact address won't be shown publicly — only the neighbourhood pin"
                      : "Start typing and pick a suggestion, or drop the pin on the map below")
                  }
                >
                  <AddressField
                    id="venue-address"
                    value={form.address}
                    general={general}
                    invalid={!!problemAt("address")}
                    placeholder={
                      ADDRESS_PLACEHOLDER[form.venueType] ?? "e.g. 123 Queen St W, Toronto, ON"
                    }
                    onType={(text) => {
                      set("address", text);
                      setAddressFrom("typed");
                      setPinNote(null);
                    }}
                    onPick={pickPlace}
                  />
                </Field>
                {oneOff && mySpots.length > 0 && (
                  <div style={{ margin: "-6px 0 14px", display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {mySpots.slice(0, 3).map((spot) => (
                      <button
                        key={spot.id}
                        type="button"
                        aria-pressed={form.reuseVenueId === spot.id}
                        onClick={() => {
                          pinAsk.current++;
                          setForm((f) => ({
                            ...f,
                            address: spot.address ?? f.address,
                            latitude: spot.latitude,
                            longitude: spot.longitude,
                            reuseVenueId: spot.id,
                          }));
                          setAddressFrom("picked");
                          setPinNote("Same spot as your last show.");
                          setFieldProblem(null);
                        }}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 999,
                          border: "2px solid #241c2b",
                          background: form.reuseVenueId === spot.id ? "#9cc6e6" : "#fbf4e3",
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#241c2b",
                          cursor: "pointer",
                        }}
                      >
                        ↺ Use my last spot: {spot.name}
                      </button>
                    ))}
                  </div>
                )}

                <div id="venue-pin" tabIndex={-1}>
                  <span style={labelStyle}>LOCATION ON THE MAP *</span>
                  <button
                    type="button"
                    onClick={locate}
                    disabled={locating}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      marginBottom: 8,
                      background: pin ? "rgba(166,217,185,0.12)" : "rgba(36,28,43,0.04)",
                      border: `1px solid ${pin ? "rgba(166,217,185,0.4)" : "rgba(36,28,43,0.1)"}`,
                      borderRadius: "0.75rem",
                      color: pin ? "#2f7048" : "#241c2b",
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
                  <PinPicker pin={pin} onPick={placePin} />
                  {problemAt("latitude", "longitude") && (
                    <FieldError id="venue-pin-error">
                      {problemAt("latitude", "longitude")}
                    </FieldError>
                  )}
                  <p style={{ color: "#5d5163", fontSize: "11px", margin: "4px 0 0" }}>
                    Or tap the map where it is. Drag the pin to move it: the address follows.
                  </p>
                </div>

                {oneOff && (
                  <OneOffShowFields
                    type={form.venueType}
                    show={form.show}
                    onChange={setShow}
                    problemAt={problemAt}
                  />
                )}

                <Field id="venue-phone" label="PHONE (optional)" error={problemAt("phone")}>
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
                <Field id="venue-website" label="WEBSITE (optional)" error={problemAt("website")}>
                  <input
                    id="venue-website"
                    type="url"
                    style={inputStyle}
                    value={form.website}
                    onChange={(e) => set("website", e.target.value)}
                    placeholder="https://yoursite.com"
                  />
                </Field>
                <Field
                  id="venue-instagram"
                  label={secure ? "YOUR INSTAGRAM (optional)" : "VENUE'S INSTAGRAM (optional)"}
                  error={problemAt("instagram")}
                  hint={
                    secure
                      ? "So people can find you. The event post comes on the last step."
                      : undefined
                  }
                >
                  <input
                    id="venue-instagram"
                    style={inputStyle}
                    value={form.instagram}
                    onChange={(e) => set("instagram", e.target.value)}
                    placeholder="@yourhandle"
                  />
                </Field>
                <Field
                  id="venue-facebook"
                  label={secure ? "YOUR FACEBOOK (optional)" : "VENUE'S FACEBOOK (optional)"}
                  error={problemAt("facebook")}
                >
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
                onClick={() => void next()}
                disabled={checking}
                style={{ ...gradientButton(canProceed), marginTop: 20 }}
              >
                {checking ? "Checking the address…" : "Next: Verify & Submit →"}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Verify */}
        {step === 2 && (
          <div>
            {secure && (
              <div style={cardStyle}>
                <h3 style={sectionTitle}>Social Media Verification</h3>
                <p
                  style={{
                    color: "#5d5163",
                    fontSize: "13px",
                    marginBottom: 14,
                    lineHeight: 1.5,
                  }}
                >
                  Paste a link to your Instagram post, Facebook event, or any public page that shows
                  this event is real. Once you send this, you get a short show link: add it to that
                  post&apos;s caption or your bio, and we&apos;ll know the post is yours.
                </p>
                <Field
                  id="venue-social"
                  label="SOCIAL MEDIA / EVENT LINK *"
                  error={problemAt("socialLink")}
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
              <h3 style={sectionTitle}>Confirm Before Submitting</h3>
              <p style={{ color: "#5d5163", fontSize: "13px", marginBottom: 14 }}>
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
                {oneOff && (
                  <Checkbox
                    checked={form.confirmHouseRules}
                    onChange={(v) => set("confirmHouseRules", v)}
                    label="Host checklist: I'll keep it safe and legal"
                    sublabel="Music winds down by 11 PM (or the neighbours know). No selling alcohol without a permit. No more people than the space safely fits."
                  />
                )}
              </div>
            </div>

            <div
              style={{
                background: "rgba(251,244,227,0.6)",
                border: "2px solid #241c2b",
                borderRadius: "1rem",
                padding: "14px 16px",
                marginBottom: 14,
              }}
            >
              <p
                style={{
                  color: "#5d5163",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                🔒 <strong style={{ color: "#241c2b" }}>Your submission is recorded.</strong> We
                keep your account and the exact time of this submission as a record. This is never
                shown publicly.
              </p>
            </div>

            <div
              style={{
                background: "rgba(156,198,230,0.06)",
                border: "2px solid #241c2b",
                borderRadius: "1rem",
                padding: "14px 16px",
                marginBottom: 14,
              }}
            >
              <p
                style={{
                  color: "#5d5163",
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
              {loading ? "Submitting..." : "Submit for Review"}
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
                color: "#241c2b",
                fontFamily: "'Space Mono', monospace",
                fontWeight: 900,
                marginBottom: 8,
                fontSize: "1.4rem",
              }}
            >
              {sent?.live ? "It's live!" : "Submitted!"}
            </h2>
            <p
              style={{
                color: "#241c2b",
                fontSize: "13px",
                marginBottom: 6,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: "#241c2b" }}>{form.name}</strong>{" "}
              {sent?.live
                ? "is on the map now: you're a trusted host, so it skips the check."
                : "has been submitted for review."}
            </p>
            <p
              style={{
                color: "#5d5163",
                fontSize: "13px",
                marginBottom: 20,
                lineHeight: 1.6,
              }}
            >
              {sent?.live
                ? "Share it: your show link is below."
                : secure
                  ? "We'll check your post and the show's details, usually within a day."
                  : "An admin will review it, usually within a day. Check back here to see how it went."}
            </p>
            {sent?.showCode && (
              <div
                style={{
                  border: "2px dashed #241c2b",
                  borderRadius: "0.75rem",
                  padding: "10px 14px",
                  marginBottom: 16,
                  textAlign: "left",
                  fontSize: "13px",
                  color: "#241c2b",
                }}
              >
                <strong>Your show link: </strong>
                <code style={{ fontWeight: 700 }}>
                  {window.location.host}/{sent.showCode}
                </code>
                <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#5d5163" }}>
                  {sent.live
                    ? "Put it in your post so fans can find the show."
                    : "Put it in your post's caption or your bio now: that's how we know the post is yours. Fans tap it to find the show."}
                </p>
              </div>
            )}
            <div
              style={{
                background: "rgba(156,198,230,0.08)",
                border: "2px solid #241c2b",
                borderRadius: "0.75rem",
                padding: "10px 16px",
                marginBottom: 24,
                display: "inline-block",
              }}
            >
              <p style={{ color: "#2f6584", fontWeight: 700, fontSize: "12px", margin: 0 }}>
                {type?.label} · {form.address}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                onClick={() => router.push("/")}
                style={{ ...gradientButton(true), fontSize: "14px" }}
              >
                Back to Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm());
                  go(0);
                }}
                style={{
                  padding: "13px",
                  background: "#fbf4e3",
                  border: "2px solid #241c2b",
                  borderRadius: 999,
                  color: "#241c2b",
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
