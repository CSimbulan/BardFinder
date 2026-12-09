"use client";

import type { ReactNode } from "react";
import {
  DEFAULT_CHARACTER,
  GENRE_NOT_ALLOWED,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  SKIN_TONES,
  VIBES,
  CUSTOM_VIBE_MAX,
} from "@/lib/character";
import { containsBadWord } from "@/lib/name-filter";

// The look picker shared by the first-time wizard and Edit Character: skin, hair, outfit colour
// and vibe. Carried over from the old app's CustomiseLook.

/** The look being edited. `showCustom` is "Other..." picked, with the genre in `customGenre`. */
export type LookDraft = {
  skin: string;
  hair: string;
  hairColor: string;
  outfit: string;
  vibe: string;
  showCustom: boolean;
  customGenre: string;
};

/** A look as the API returns it (plain strings; the server checks them on save). */
type StoredCharacter = Record<"skin" | "hair" | "hairColor" | "outfit" | "vibe", string>;

export function draftFrom(character: StoredCharacter | null | undefined): LookDraft {
  const c = character ?? DEFAULT_CHARACTER;
  return { ...pickLook(c), showCustom: false, customGenre: "" };
}

const pickLook = (c: StoredCharacter) => ({
  skin: c.skin,
  hair: c.hair,
  hairColor: c.hairColor,
  outfit: c.outfit,
  vibe: c.vibe,
});

/** The character to save: the typed genre when "Other..." is picked. */
export function draftToCharacter(draft: LookDraft): StoredCharacter {
  const look = pickLook(draft);
  return draft.showCustom ? { ...look, vibe: draft.customGenre.trim().toLowerCase() } : look;
}

/** The problem with the typed genre, if any ("" when fine or not typing one). */
export function customGenreError(draft: LookDraft): string {
  return draft.showCustom && containsBadWord(draft.customGenre) ? GENRE_NOT_ALLOWED : "";
}

/** Whether the look can be saved (a typed genre must be there and allowed). */
export const lookReady = (draft: LookDraft) =>
  !draft.showCustom || (draft.customGenre.trim().length > 0 && !customGenreError(draft));

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ marginBottom: 18 }}>
      <p
        style={{
          color: "rgba(255,255,255,0.4)",
          fontSize: "10px",
          fontWeight: 700,
          letterSpacing: "0.15em",
          marginBottom: 8,
        }}
      >
        {label.toUpperCase()}
      </p>
      {children}
    </div>
  );
}

function ColorRow({
  colors,
  selected,
  onSelect,
  name,
}: {
  colors: readonly string[];
  selected: string;
  onSelect: (color: string) => void;
  /** For screen readers: "Skin Tone 1", "Skin Tone 2"... */
  name: string;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {colors.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={`${name} ${i + 1}`}
          aria-pressed={selected === c}
          onClick={() => onSelect(c)}
          style={{
            width: 30,
            height: 30,
            borderRadius: "50%",
            background: c,
            border: selected === c ? "3px solid white" : "2px solid rgba(255,255,255,0.15)",
            cursor: "pointer",
            boxShadow: selected === c ? "0 0 0 2px rgba(34,211,238,0.6)" : "none",
            transform: selected === c ? "scale(1.2)" : "scale(1)",
            transition: "all 0.15s",
          }}
        />
      ))}
    </div>
  );
}

export function CustomiseLook({
  draft,
  onChange,
}: {
  draft: LookDraft;
  onChange: (draft: LookDraft) => void;
}) {
  const set = (changes: Partial<LookDraft>) => onChange({ ...draft, ...changes });
  const genreError = customGenreError(draft);

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Section label="Skin Tone">
        <ColorRow
          name="Skin Tone"
          colors={SKIN_TONES}
          selected={draft.skin}
          onSelect={(skin) => set({ skin })}
        />
      </Section>

      <Section label="Hair Style">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {HAIR_STYLES.map((h) => {
            const on = draft.hair === h.id;
            return (
              <button
                key={h.id}
                type="button"
                aria-pressed={on}
                onClick={() => set({ hair: h.id })}
                style={{
                  padding: "5px 12px",
                  borderRadius: 999,
                  fontSize: "11px",
                  fontWeight: 700,
                  border: "1px solid",
                  cursor: "pointer",
                  background: on
                    ? "linear-gradient(135deg,#22d3ee,#3b82f6)"
                    : "rgba(255,255,255,0.05)",
                  color: on ? "white" : "rgba(255,255,255,0.5)",
                  borderColor: on ? "#22d3ee" : "rgba(255,255,255,0.1)",
                  transition: "all 0.15s",
                }}
              >
                {h.emoji} {h.label}
              </button>
            );
          })}
        </div>
      </Section>

      {draft.hair !== "bald" && (
        <Section label="Hair Color">
          <ColorRow
            name="Hair Color"
            colors={HAIR_COLORS}
            selected={draft.hairColor}
            onSelect={(hairColor) => set({ hairColor })}
          />
        </Section>
      )}

      <Section label="Outfit Color">
        <ColorRow
          name="Outfit Color"
          colors={OUTFIT_COLORS}
          selected={draft.outfit}
          onSelect={(outfit) => set({ outfit })}
        />
      </Section>

      <Section label="Your Vibe">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
          {VIBES.map((v) => {
            const isOther = v.id === "other";
            const selected = isOther ? draft.showCustom : draft.vibe === v.id && !draft.showCustom;
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  isOther ? set({ showCustom: true }) : set({ vibe: v.id, showCustom: false })
                }
                style={{
                  padding: "10px 6px",
                  borderRadius: "0.875rem",
                  cursor: "pointer",
                  textAlign: "center",
                  background: selected ? `${v.color}22` : "rgba(255,255,255,0.04)",
                  border: `2px solid ${selected ? v.color : "rgba(255,255,255,0.07)"}`,
                  transition: "all 0.15s",
                  boxShadow: selected ? `0 0 14px ${v.color}40` : "none",
                }}
              >
                <div aria-hidden="true" style={{ fontSize: "1.2rem", marginBottom: 3 }}>
                  {v.emoji}
                </div>
                <p
                  style={{
                    color: selected ? v.color : "rgba(255,255,255,0.5)",
                    fontWeight: 700,
                    margin: 0,
                    fontSize: "10px",
                  }}
                >
                  {v.label}
                </p>
              </button>
            );
          })}
        </div>
        {draft.showCustom && (
          <div style={{ marginTop: 10 }}>
            <input
              className="dark-input"
              aria-label="Your Genre"
              placeholder="e.g. Afrobeats, Shoegaze..."
              value={draft.customGenre}
              onChange={(e) => set({ customGenre: e.target.value })}
              maxLength={CUSTOM_VIBE_MAX}
              autoFocus
            />
            {genreError ? (
              <p role="alert" style={{ color: "#fca5a5", fontSize: "11px", marginTop: 5 }}>
                ⚠️ {genreError}
              </p>
            ) : (
              <p style={{ color: "rgba(255,255,255,0.2)", fontSize: "10px", marginTop: 5 }}>
                Keep it clean!
              </p>
            )}
          </div>
        )}
      </Section>
    </div>
  );
}
