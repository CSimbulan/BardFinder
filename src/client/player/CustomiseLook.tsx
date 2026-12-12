"use client";

import type { ReactNode } from "react";
import { DEFAULT_CHARACTER, HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from "@/lib/character";

// The look picker shared by the first-time wizard and Edit Character: skin, hair and the base
// outfit's colour (bare skin by default; greyed out while store clothes cover it). Carried over from the old app's CustomiseLook (favourite genres have their own picker).

/** The look being edited (plain strings; the server checks them on save). */
export type LookDraft = Record<"skin" | "hair" | "hairColor" | "outfit", string>;

export function draftFrom(character: LookDraft | null | undefined): LookDraft {
  const c = character ?? DEFAULT_CHARACTER;
  return draftToCharacter(c);
}

/** Just the look's fields (an API character also carries __typename). */
export const draftToCharacter = (c: LookDraft): LookDraft => ({
  skin: c.skin,
  hair: c.hair,
  hairColor: c.hairColor,
  outfit: c.outfit,
});

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ marginBottom: 18 }}>
      <p
        style={{
          color: "#5d5163",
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
  swatch = (c) => c,
  labelOf,
  disabled = false,
}: {
  colors: readonly string[];
  selected: string;
  onSelect: (color: string) => void;
  /** For screen readers: "Skin Tone 1", "Skin Tone 2"... */
  name: string;
  /** The colour shown for a value (the bare outfit shows the skin tone). */
  swatch?: (value: string) => string;
  /** A name for a value, instead of "<name> <n>". */
  labelOf?: (value: string, index: number) => string | null;
  disabled?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {colors.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={labelOf?.(c, i) ?? `${name} ${i + 1}`}
          aria-pressed={selected === c}
          disabled={disabled}
          onClick={() => onSelect(c)}
          style={{
            width: 30,
            height: 30,
            borderRadius: "50%",
            background: swatch(c),
            cursor: disabled ? "not-allowed" : "pointer",
            border: selected === c ? "3px solid #241c2b" : "2px solid rgba(36,28,43,0.15)",
            boxShadow: selected === c ? "0 0 0 2px rgba(156,198,230,0.6)" : "none",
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
  /** Store clothes they're wearing (top and bottoms), which keep their own colours. */
  coveredBy?: string[];
}) {
  const set = (changes: Partial<LookDraft>) => onChange({ ...draft, ...changes });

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
                  background: on ? "#9cc6e6" : "rgba(36,28,43,0.05)",
                  color: on ? "#241c2b" : "#5d5163",
                  borderColor: on ? "#9cc6e6" : "rgba(36,28,43,0.1)",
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
    </div>
  );
}
