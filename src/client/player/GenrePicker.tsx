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
      style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
    >
      {GENRES.map((g) => {
        const on = selected.includes(g.id);
        return (
          <button
            key={g.id}
            type="button"
            className="h-chip"
            aria-pressed={on}
            onClick={() => toggle(g.id)}
            style={{ cursor: "pointer", textTransform: "capitalize" }}
          >
            {genreLabel(g.id)}
          </button>
        );
      })}
    </div>
  );
}
