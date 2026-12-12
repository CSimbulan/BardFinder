"use client";

import { useMutation } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type FormEvent } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { WalkingAvatar } from "@/client/avatar/WalkingAvatar";
import { CREATE_CHARACTER } from "@/client/operations";
import { PLAYER_NAME_MAX } from "@/lib/character";
import { CustomiseLook, draftFrom, draftToCharacter } from "./CustomiseLook";
import { GenrePicker } from "./GenrePicker";

// The first-time wizard every new account goes through before the app (Name Your Bard,
// Customize Your Look, then Pick Your Genres), carried over from the old app's CreationWizard.
// The server sends anyone without a character here, and refuses a second one.

const STEPS = [
  { title: "Name Your Bard" },
  { title: "Customize Your Look" },
  { title: "Pick Your Genres" },
];
const LAST_STEP = STEPS.length - 1;

const nextButton: CSSProperties = {
  flex: 2,
  padding: "13px",
  background: "#f2d184",
  border: "2.5px solid #241c2b",
  borderRadius: 12,
  color: "#241c2b",
  fontWeight: 700,
  fontSize: "14px",
  cursor: "pointer",
  boxShadow: "0 3px 0 #241c2b",
  fontFamily: "'Space Mono', monospace",
};

export function CharacterWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [draft, setDraft] = useState(() => draftFrom(null));
  const [genres, setGenres] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createCharacter, { loading: saving }] = useMutation(CREATE_CHARACTER);

  const canProceed = displayName.trim().length > 0;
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
        background: "#f2e8d3",
        padding: "1.5rem 1rem 6rem",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 20, width: "100%", maxWidth: 460 }}>
        <p
          style={{
            color: "#5d5163",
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
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.6rem",
            margin: "0 0 14px",
          }}
        >
          {STEPS[step]!.title}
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
                background: s <= step ? "#241c2b" : "#fbf4e3",
                border: "2px solid #241c2b",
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
                color: "#5d5163",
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
          <form id="name-step" onSubmit={next} className="h-stk" style={{ padding: "1.25rem" }}>
            <label
              htmlFor="player-name"
              style={{
                display: "block",
                color: "#5d5163",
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
            <p style={{ color: "#5d5163", fontSize: "11px", marginTop: 6 }}>
              {displayName.length}/{PLAYER_NAME_MAX}
            </p>
            <div
              style={{
                marginTop: 12,
                padding: "10px 14px",
                background: "rgba(156,198,230,0.06)",
                border: "2px solid #241c2b",
                borderRadius: "0.75rem",
              }}
            >
              <p
                style={{
                  color: "#5d5163",
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                Email and real name are never shown. Friends connect via your display name or friend
                code.
              </p>
            </div>
          </form>
        )}

        {step === 1 && (
          <div className="h-stk" style={{ padding: "1.25rem" }}>
            <CustomiseLook draft={draft} onChange={setDraft} />
          </div>
        )}

        {step === 2 && (
          <div className="h-stk" style={{ padding: "1.25rem" }}>
            <p
              style={{
                color: "#5d5163",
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
            style={{ color: "#a83a2a", fontSize: "13px", margin: 0, textAlign: "center" }}
          >
            {error}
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
                background: "#fbf4e3",
                border: "2.5px solid #241c2b",
                borderRadius: 12,
                boxShadow: "0 3px 0 #241c2b",
                color: "#241c2b",
                fontWeight: 700,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Back
            </button>
          )}
          {step === 0 ? (
            <button
              type="submit"
              form="name-step"
              disabled={!canProceed}
              style={{ ...nextButton, opacity: canProceed ? 1 : 0.4 }}
            >
              Next
            </button>
          ) : step < LAST_STEP ? (
            <button type="button" onClick={() => setStep(step + 1)} style={nextButton}>
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={save}
              disabled={saving || !canSave}
              style={{ ...nextButton, opacity: canSave ? 1 : 0.4 }}
            >
              {saving ? "Creating..." : "Enter BardFinder"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
