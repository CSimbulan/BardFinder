"use client";

import { useMutation } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type FormEvent } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { WalkingAvatar } from "@/client/avatar/WalkingAvatar";
import { CREATE_CHARACTER } from "@/client/operations";
import { NAME_NOT_ALLOWED, PLAYER_NAME_MAX } from "@/lib/character";
import { containsBadWord } from "@/lib/name-filter";
import { CustomiseLook, draftFrom, draftToCharacter } from "./CustomiseLook";
import { GenrePicker } from "./GenrePicker";

// The first-time wizard every new account goes through before the app (Name Your Bard,
// Customize Your Look, then Pick Your Genres), carried over from the old app's CreationWizard.
// The server sends anyone without a character here, and refuses a second one.

const STEPS = [
  { title: "Name Your Bard", emoji: "✍️" },
  { title: "Customize Your Look", emoji: "🎨" },
  { title: "Pick Your Genres", emoji: "🎶" },
];
const LAST_STEP = STEPS.length - 1;

const nextButton: CSSProperties = {
  flex: 2,
  padding: "13px",
  background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
  border: "none",
  borderRadius: 999,
  color: "white",
  fontWeight: 800,
  fontSize: "14px",
  cursor: "pointer",
  boxShadow: "0 4px 16px rgba(34,211,238,0.3)",
  fontFamily: "Poppins,sans-serif",
};

export function CharacterWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [draft, setDraft] = useState(() => draftFrom(null));
  const [genres, setGenres] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createCharacter, { loading: saving }] = useMutation(CREATE_CHARACTER);

  const nameError = containsBadWord(displayName) ? NAME_NOT_ALLOWED : "";
  const canProceed = displayName.trim().length > 0 && !nameError;
  const canSave = canProceed && genres.length > 0;

  const next = (e: FormEvent) => {
    e.preventDefault();
    if (canProceed) setStep(1);
  };

  const save = async () => {
    if (!canSave) return;
    setError(null);
    try {
      await createCharacter({
        variables: {
          playerName: displayName.trim(),
          character: draftToCharacter(draft),
          favoriteGenres: genres,
        },
      });
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse at 50% 0%,#1e3a5f 0%,#0f172a 50%,#0a0a1e 100%)",
        padding: "1.5rem 1rem 6rem",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 20, width: "100%", maxWidth: 460 }}>
        <p
          style={{
            color: "rgba(255,255,255,0.4)",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.15em",
            marginBottom: 4,
          }}
        >
          WELCOME TO BARDFINDER
        </p>
        <h1
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "1.6rem",
            margin: "0 0 14px",
          }}
        >
          <span aria-hidden="true">{STEPS[step]!.emoji}</span> {STEPS[step]!.title}
        </h1>
        <div
          role="img"
          aria-label={`Step ${step + 1} of ${STEPS.length}`}
          style={{ display: "flex", justifyContent: "center", gap: 8 }}
        >
          {STEPS.map((_, s) => (
            <div
              key={s}
              style={{
                width: s === step ? 24 : 8,
                height: 8,
                borderRadius: 999,
                background: s <= step ? "#22d3ee" : "rgba(255,255,255,0.15)",
                transition: "all 0.3s",
              }}
            />
          ))}
        </div>
      </div>

      <div
        style={{ width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 14 }}
      >
        {/* Live preview */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div
            className="avatar-frame"
            style={{
              padding: "16px 28px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
            }}
          >
            <WalkingAvatar look={draftToCharacter(draft)} size={72} fps={8} />
            <p
              style={{
                color: "rgba(255,255,255,0.3)",
                fontSize: "9px",
                fontWeight: 700,
                letterSpacing: "0.1em",
                margin: 0,
              }}
            >
              PREVIEW
            </p>
          </div>
        </div>

        {step === 0 && (
          <form id="name-step" onSubmit={next} className="glow-card" style={{ padding: "1.25rem" }}>
            <label
              htmlFor="player-name"
              style={{
                display: "block",
                color: "rgba(255,255,255,0.5)",
                fontSize: "13px",
                marginBottom: 14,
                lineHeight: 1.6,
              }}
            >
              Choose a display name — this is what other players see. Your real name stays private.
            </label>
            <input
              id="player-name"
              className="dark-input"
              placeholder="e.g. NightCrawler, QueenWest, JazzHunter..."
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={PLAYER_NAME_MAX}
              autoComplete="nickname"
              autoFocus
            />
            {nameError && (
              <p role="alert" style={{ color: "#fca5a5", fontSize: "12px", marginTop: 6 }}>
                ⚠️ {nameError}
              </p>
            )}
            <p style={{ color: "rgba(255,255,255,0.2)", fontSize: "11px", marginTop: 6 }}>
              {displayName.length}/{PLAYER_NAME_MAX}
            </p>
            <div
              style={{
                marginTop: 12,
                padding: "10px 14px",
                background: "rgba(34,211,238,0.06)",
                border: "1px solid rgba(34,211,238,0.15)",
                borderRadius: "0.75rem",
              }}
            >
              <p
                style={{
                  color: "rgba(255,255,255,0.4)",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                🔒 Email and real name are never shown. Friends connect via your display name or
                friend code.
              </p>
            </div>
          </form>
        )}

        {step === 1 && (
          <div className="glow-card" style={{ padding: "1.25rem" }}>
            <CustomiseLook draft={draft} onChange={setDraft} />
          </div>
        )}

        {step === 2 && (
          <div className="glow-card" style={{ padding: "1.25rem" }}>
            <p
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: "13px",
                margin: "0 0 14px",
                lineHeight: 1.6,
              }}
            >
              Pick as many as you like. Discover shows these first, and you can change them on your
              profile.
            </p>
            <GenrePicker selected={genres} onChange={setGenres} />
          </div>
        )}

        {error && (
          <p
            role="alert"
            style={{ color: "#fca5a5", fontSize: "13px", margin: 0, textAlign: "center" }}
          >
            ⚠️ {error}
          </p>
        )}

        <div style={{ display: "flex", gap: 10 }}>
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              style={{
                flex: 1,
                padding: "13px",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 999,
                color: "rgba(255,255,255,0.7)",
                fontWeight: 700,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              ← Back
            </button>
          )}
          {step === 0 ? (
            <button
              type="submit"
              form="name-step"
              disabled={!canProceed}
              style={{ ...nextButton, opacity: canProceed ? 1 : 0.4 }}
            >
              Next →
            </button>
          ) : step < LAST_STEP ? (
            <button type="button" onClick={() => setStep(step + 1)} style={nextButton}>
              Next →
            </button>
          ) : (
            <button
              type="button"
              onClick={save}
              disabled={saving || !canSave}
              style={{ ...nextButton, opacity: canSave ? 1 : 0.4 }}
            >
              {saving ? "Creating..." : "🎵 Enter BardFinder"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
