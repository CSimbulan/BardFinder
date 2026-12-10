"use client";

import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { BUSKER_PINS_QUERY, DAILY_QUESTS_QUERY, GO_LIVE, SPOT_BUSKER } from "@/client/operations";
import { currentFix } from "@/client/points/geolocation";
import { soundBuy, soundError } from "@/client/sounds";
import { ErrorNote, inputStyle } from "@/client/venues/form-ui";
import { BUSKER_GENRES, PERFORMING_HOURS, SPOTTED_MINUTES, TIP_SITES } from "@/lib/buskers";
import { genreColor } from "@/lib/events";
import { buskerGenreLabel } from "./labels";

// "Live Music Nearby", ported from the old app's busker sheet: a busker puts themselves on the
// map, or a player drops a pin on one they see. The pin goes where the phone says they are.

type Kind = "PERFORMING" | "SPOTTED";
type Done = { kind: Kind; merged: boolean };

const fieldLabel = {
  display: "block",
  color: "rgba(255,255,255,0.55)",
  fontSize: "10px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  margin: "0 0 6px",
} as const;

export function BuskerPost({
  open,
  playerName,
  onClose,
}: {
  open: boolean;
  /** Fills in the stage name to start with. */
  playerName: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const refetch = { refetchQueries: [BUSKER_PINS_QUERY, DAILY_QUESTS_QUERY] };
  const [goLive] = useMutation(GO_LIVE, refetch);
  const [spot] = useMutation(SPOT_BUSKER, refetch);
  const [step, setStep] = useState<0 | 1>(0);
  const [kind, setKind] = useState<Kind>("PERFORMING");
  const [form, setForm] = useState({
    // null until they type: then their player name shows (it may load after the sheet opens).
    name: null as string | null,
    genre: "jazz",
    description: "",
    tipLink: "",
    hours: 2,
  });
  const [posting, setPosting] = useState<false | "locating" | "posting">(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStep(0);
      setDone(null);
      setError(null);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const color = genreColor(form.genre);

  const post = async () => {
    setError(null);
    setPosting("locating");
    try {
      const fix = await currentFix("busker");
      setPosting("posting");
      if (kind === "PERFORMING") {
        await goLive({
          variables: {
            input: {
              ...fix,
              name: form.name ?? playerName,
              genre: form.genre,
              description: form.description || null,
              tipLink: form.tipLink || null,
              hours: form.hours,
            },
          },
        });
        setDone({ kind, merged: false });
      } else {
        const result = await spot({
          variables: {
            input: { ...fix, genre: form.genre, description: form.description || null },
          },
        });
        setDone({ kind, merged: result.data?.spotBusker.addedToExisting ?? false });
      }
      soundBuy();
    } catch (err) {
      soundError();
      setError(errorMessage(err));
    } finally {
      setPosting(false);
    }
  };

  const chip = (on: boolean, c = "#22d3ee") =>
    ({
      padding: "5px 12px",
      borderRadius: 999,
      fontSize: "12px",
      fontWeight: 700,
      border: "1px solid",
      cursor: "pointer",
      // White text on a tint of the colour: some genre colours (folk's grey) are too dark to read.
      background: on ? `${c}40` : "rgba(255,255,255,0.04)",
      color: on ? "white" : "rgba(255,255,255,0.6)",
      borderColor: on ? c : "rgba(255,255,255,0.12)",
    }) as const;

  return (
    <dialog ref={ref} className="bf-sheet" aria-labelledby="busker-post-title" onClose={onClose}>
      <div
        aria-hidden
        style={{
          width: 40,
          height: 4,
          borderRadius: 999,
          background: "rgba(255,255,255,0.15)",
          margin: "0 auto 20px",
        }}
      />

      {done ? (
        <div style={{ textAlign: "center", padding: "1rem 0" }}>
          <div aria-hidden style={{ fontSize: "4rem", marginBottom: 16 }}>
            {done.kind === "PERFORMING" ? "🎵" : "👀"}
          </div>
          <h2
            id="busker-post-title"
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              fontSize: "1.4rem",
              margin: "0 0 8px",
            }}
          >
            {done.kind === "PERFORMING"
              ? "You're Live!"
              : done.merged
                ? "Sighting Added!"
                : "Pin Dropped!"}
          </h2>
          <p
            style={{
              color: "rgba(255,255,255,0.6)",
              fontSize: "13px",
              lineHeight: 1.6,
              margin: "0 0 20px",
            }}
          >
            {done.kind === "PERFORMING"
              ? `You're on the map for ${form.hours} ${form.hours === 1 ? "hour" : "hours"}. People nearby can see you performing!`
              : done.merged
                ? "Someone already pinned this busker, so we added your sighting to their pin."
                : "Thanks for spotting! Others can now find this busker."}
          </p>
          <button
            type="button"
            className="bf-button bf-button-primary"
            onClick={() => ref.current?.close()}
          >
            Done
          </button>
        </div>
      ) : step === 0 ? (
        <>
          <h2
            id="busker-post-title"
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              fontSize: "1.3rem",
              margin: "0 0 6px",
              textAlign: "center",
            }}
          >
            🎵 Live Music Nearby
          </h2>
          <p
            style={{
              color: "rgba(255,255,255,0.55)",
              fontSize: "13px",
              textAlign: "center",
              margin: "0 0 24px",
            }}
          >
            What are you doing?
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
            {(
              [
                {
                  kind: "PERFORMING",
                  emoji: "🎸",
                  title: "I'm Performing",
                  desc: "Post yourself on the map — let people find you",
                },
                {
                  kind: "SPOTTED",
                  emoji: "👀",
                  title: "I Spotted a Busker",
                  desc: "Drop a pin so others can find them too",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.kind}
                type="button"
                onClick={() => {
                  setKind(opt.kind);
                  setError(null);
                  setStep(1);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "16px",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "1.25rem",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    background: "rgba(34,211,238,0.1)",
                    border: "1px solid rgba(34,211,238,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.5rem",
                    flexShrink: 0,
                  }}
                >
                  {opt.emoji}
                </span>
                <span>
                  <span
                    style={{
                      display: "block",
                      fontFamily: "Poppins,sans-serif",
                      fontWeight: 800,
                      color: "white",
                      margin: "0 0 3px",
                      fontSize: "14px",
                    }}
                  >
                    {opt.title}
                  </span>
                  <span
                    style={{ display: "block", color: "rgba(255,255,255,0.55)", fontSize: "12px" }}
                  >
                    {opt.desc}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="bf-button bf-button-outlined"
            style={{ width: "100%" }}
            onClick={() => ref.current?.close()}
          >
            Cancel
          </button>
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
            <button
              type="button"
              onClick={() => setStep(0)}
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 999,
                padding: "5px 12px",
                color: "rgba(255,255,255,0.6)",
                fontWeight: 700,
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              ← Back
            </button>
            <h2
              id="busker-post-title"
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                fontSize: "1.1rem",
                margin: 0,
              }}
            >
              {kind === "PERFORMING" ? "🎸 Your Performance" : "👀 Spotted Busker"}
            </h2>
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 20 }}>
            {kind === "PERFORMING" && (
              <div>
                <label htmlFor="busker-name" style={fieldLabel}>
                  YOUR NAME / STAGE NAME
                </label>
                <input
                  id="busker-name"
                  value={form.name ?? playerName}
                  maxLength={40}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Maria Santos, The Jazz Trio"
                  style={inputStyle}
                />
              </div>
            )}

            <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
              <legend style={fieldLabel}>GENRE</legend>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {BUSKER_GENRES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={form.genre === g}
                    onClick={() => setForm({ ...form, genre: g })}
                    style={chip(form.genre === g, form.genre === g ? color : undefined)}
                  >
                    {buskerGenreLabel(g)}
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="busker-description" style={fieldLabel}>
                QUICK DESCRIPTION (optional)
              </label>
              <input
                id="busker-description"
                value={form.description}
                maxLength={80}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={
                  kind === "PERFORMING"
                    ? "e.g. Playing originals + Bossa Nova covers"
                    : "e.g. Violinist by the subway entrance"
                }
                style={inputStyle}
              />
            </div>

            {kind === "PERFORMING" && (
              <>
                <div>
                  <label htmlFor="busker-tip" style={fieldLabel}>
                    TIP LINK (optional)
                  </label>
                  <input
                    id="busker-tip"
                    value={form.tipLink}
                    maxLength={200}
                    inputMode="url"
                    autoCapitalize="none"
                    onChange={(e) => setForm({ ...form, tipLink: e.target.value })}
                    placeholder="e.g. ko-fi.com/yourname"
                    aria-describedby="busker-tip-help"
                    style={inputStyle}
                  />
                  <p
                    id="busker-tip-help"
                    style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", margin: "6px 0 0" }}
                  >
                    {TIP_SITES.map((s) => s.name).join(", ")}
                  </p>
                </div>
                <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
                  <legend style={fieldLabel}>PIN LASTS FOR</legend>
                  <div style={{ display: "flex", gap: 8 }}>
                    {PERFORMING_HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        aria-pressed={form.hours === h}
                        onClick={() => setForm({ ...form, hours: h })}
                        style={{
                          ...chip(form.hours === h),
                          flex: 1,
                          padding: "9px",
                          borderRadius: "0.875rem",
                          fontSize: "13px",
                        }}
                      >
                        {h} h
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            {kind === "SPOTTED" && (
              <p
                style={{
                  color: "rgba(255,255,255,0.55)",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                The pin goes where you&apos;re standing and lasts {SPOTTED_MINUTES} minutes. If
                someone already pinned this busker, your sighting is added to their pin.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={post}
            disabled={posting !== false}
            style={{
              width: "100%",
              padding: "14px",
              background: "linear-gradient(135deg,#0891b2,#2563eb)",
              border: "none",
              borderRadius: "1rem",
              color: "white",
              fontWeight: 800,
              fontSize: "14px",
              cursor: "pointer",
              fontFamily: "Poppins,sans-serif",
              boxShadow: "0 8px 24px rgba(34,211,238,0.3)",
              opacity: posting ? 0.7 : 1,
            }}
          >
            {posting === "locating"
              ? "Finding your location..."
              : posting === "posting"
                ? "Posting..."
                : kind === "PERFORMING"
                  ? "🎵 Go Live on the Map"
                  : "📍 Drop the Pin"}
          </button>
        </>
      )}
    </dialog>
  );
}
