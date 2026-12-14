"use client";

import { useMutation } from "@apollo/client/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { SET_SHOW_BANDS } from "@/client/operations";
import { BAND_NAME_MAX, BANDS_MAX } from "@/lib/one-offs";

// Who plays a one-off, one band per row in the order they play: Edit Event shows it in the form,
// and the poster's Edit Bands opens it in a dialog. Blank rows are dropped when it's saved.

const inputStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  width: "100%",
  padding: "9px 12px",
  borderRadius: "0.75rem",
  border: "2px solid #241c2b",
  background: "#fbf4e3",
  color: "#241c2b",
  fontSize: "14px",
  boxSizing: "border-box",
};

const iconButton: CSSProperties = {
  width: 36,
  height: 36,
  flexShrink: 0,
  border: "2px solid #241c2b",
  borderRadius: 999,
  background: "transparent",
  color: "#241c2b",
  fontWeight: 800,
  cursor: "pointer",
};

/** The rows to edit: the saved list, plus one empty row to type into. */
export const bandRows = (bands: readonly string[]) => [...bands, ""];

export function BandsEditor({
  bands,
  onChange,
  idPrefix = "band",
}: {
  bands: string[];
  onChange: (bands: string[]) => void;
  idPrefix?: string;
}) {
  const setAt = (index: number, name: string) =>
    onChange(bands.map((b, i) => (i === index ? name : b)));
  const remove = (index: number) => {
    const next = bands.filter((_, i) => i !== index);
    onChange(next.length ? next : [""]);
  };
  const moveUp = (index: number) => {
    const next = [...bands];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
        In the order they play. Bands that join through the lineup are listed first.
      </p>
      <ol
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: 8,
        }}
      >
        {bands.map((band, index) => (
          <li key={index} style={{ display: "flex", gap: 6, alignItems: "center", minWidth: 0 }}>
            <span
              aria-hidden
              style={{ color: "#5a4a94", fontWeight: 800, fontSize: "12px", width: 22 }}
            >
              {index + 1}
            </span>
            <input
              id={`${idPrefix}-${index}`}
              aria-label={`Band ${index + 1}`}
              value={band}
              maxLength={BAND_NAME_MAX}
              placeholder="Band name"
              onChange={(e) => setAt(index, e.target.value)}
              style={inputStyle}
            />
            <button
              type="button"
              title="Move Up"
              aria-label={`Move ${band || `band ${index + 1}`} up`}
              disabled={index === 0}
              onClick={() => moveUp(index)}
              style={{ ...iconButton, opacity: index === 0 ? 0.3 : 1 }}
            >
              ↑
            </button>
            <button
              type="button"
              title="Remove"
              aria-label={`Remove ${band || `band ${index + 1}`}`}
              onClick={() => remove(index)}
              style={iconButton}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      {bands.length < BANDS_MAX && (
        <button
          type="button"
          className="bf-button bf-button-outlined"
          onClick={() => onChange([...bands, ""])}
          style={{ alignSelf: "flex-start" }}
        >
          + Add Band
        </button>
      )}
    </div>
  );
}

/**
 * The poster's Edit Bands: the band list in a dialog, saved as you press Save. Open it with
 * `open`; it calls `onClose` with whether it saved.
 */
export function EditBandsDialog({
  open,
  eventId,
  bands,
  onClose,
}: {
  open: boolean;
  eventId: string;
  bands: readonly string[];
  onClose: (saved: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<string[]>(() => bandRows(bands));
  const [error, setError] = useState<string | null>(null);
  const saved = useRef(false);
  const [save, { loading }] = useMutation(SET_SHOW_BANDS);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      saved.current = false;
      setRows(bandRows(bands));
      setError(null);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, bands]);

  const submit = async () => {
    setError(null);
    try {
      await save({ variables: { eventId, bands: rows.filter((b) => b.trim()) } });
      saved.current = true;
      ref.current?.close();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="edit-bands-title"
      className="bf-dialog"
      onClose={() => onClose(saved.current)}
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
      >
        <h2
          id="edit-bands-title"
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Edit Bands
        </h2>
        <BandsEditor bands={rows} onChange={setRows} idPrefix="poster-band" />
        {error && (
          <p role="alert" style={{ color: "#a83a2a", fontSize: "13px", margin: 0 }}>
            {error}
          </p>
        )}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="bf-button bf-button-outlined"
          >
            Cancel
          </button>
          <button type="submit" disabled={loading} className="bf-button bf-button-primary">
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
