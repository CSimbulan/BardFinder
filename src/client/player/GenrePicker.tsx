"use client";

import { GENRES, genreLabel } from "@/lib/character";

// Favourite genres as a grid of tiles, any number picked. Used when making a character and on
// the profile (Discover shows the picked genres' shows first).

export function GenrePicker({
  selected,
  onChange,
}: {
  selected: readonly string[];
  onChange: (genres: string[]) => void;
}) {
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((g) => g !== id) : [...selected, id]);

  return (
    <div
      role="group"
      aria-label="Fave Genres"
      style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}
    >
      {GENRES.map((g) => {
        const on = selected.includes(g.id);
        return (
          <button
            key={g.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(g.id)}
            style={{
              padding: "10px 6px",
              borderRadius: "0.875rem",
              cursor: "pointer",
              textAlign: "center",
              // Dark text on a light tile: some genre colours are too pale to read as text.
              background: on ? `${g.color}40` : "rgba(36,28,43,0.04)",
              border: `2px solid ${on ? g.color : "rgba(36,28,43,0.12)"}`,
              transition: "all 0.15s",
              boxShadow: on ? `0 0 14px ${g.color}40` : "none",
            }}
          >
            <div aria-hidden="true" style={{ fontSize: "1.2rem", marginBottom: 3 }}>
              {g.emoji}
            </div>
            <p
              style={{
                color: on ? "#241c2b" : "#5d5163",
                fontWeight: 700,
                margin: 0,
                fontSize: "10px",
                textTransform: "capitalize",
              }}
            >
              {genreLabel(g.id)}
            </p>
          </button>
        );
      })}
    </div>
  );
}
