"use client";

// Form pieces the venue screens share (Add Venue, claims, Request to Play, open slots), in the
// old app's style: dark inputs with a cyan edge, small capital labels.
import type { CSSProperties, ReactNode } from "react";
import { showDay } from "@/lib/events";
import { torontoTime } from "@/lib/toronto-time";

/** "Fri, Dec 12" for a Toronto date ("2026-12-12"). */
export const dayText = (date: string) => showDay(torontoTime(date, "12:00"), { comma: true });

export const inputStyle: CSSProperties = {
  width: "100%",
  padding: "11px 14px",
  borderRadius: "0.75rem",
  border: "2px solid #241c2b",
  background: "#fbf4e3",
  color: "#241c2b",
  colorScheme: "dark",
  fontSize: "14px",
  outline: "none",
  boxSizing: "border-box",
};

export const labelStyle: CSSProperties = {
  color: "#241c2b",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  marginBottom: 4,
  display: "block",
};

export const cardStyle: CSSProperties = {
  background: "rgba(251,244,227,0.85)",
  border: "2px solid #241c2b",
  borderRadius: "1.25rem",
  padding: "1.5rem",
  marginBottom: 14,
};

export const sectionTitle: CSSProperties = {
  color: "#241c2b",
  fontFamily: "'Space Mono', monospace",
  fontWeight: 800,
  fontSize: "1rem",
  margin: "0 0 4px",
};

/** The cyan-to-blue pill the old forms used for their main button. */
export function gradientButton(enabled: boolean): CSSProperties {
  return {
    width: "100%",
    padding: "13px",
    background: enabled ? "#9cc6e6" : "rgba(36,28,43,0.1)",
    border: "none",
    borderRadius: 999,
    color: "#241c2b",
    fontWeight: 800,
    fontSize: "15px",
    cursor: enabled ? "pointer" : "not-allowed",
    fontFamily: "'Space Mono', monospace",
    opacity: enabled ? 1 : 0.5,
  };
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  /** A problem with this field, shown right under it (its id is `${id}-error`). */
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      {children}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      {hint && <p style={{ color: "#5d5163", fontSize: "11px", margin: "4px 0 0" }}>{hint}</p>}
    </div>
  );
}

/** A problem shown right under the field it's about. */
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p
      id={id}
      role="alert"
      style={{ color: "#a83a2a", fontSize: "12px", fontWeight: 700, margin: "6px 0 0" }}
    >
      {children}
    </p>
  );
}

/** A big tick box with a label and a smaller line under it. */
export function Checkbox({
  checked,
  onChange,
  label,
  sublabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  sublabel?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        background: checked ? "rgba(156,198,230,0.08)" : "rgba(36,28,43,0.02)",
        border: `1px solid ${checked ? "rgba(156,198,230,0.4)" : "rgba(36,28,43,0.08)"}`,
        borderRadius: "0.75rem",
        padding: "12px 14px",
        cursor: "pointer",
        textAlign: "left",
        width: "100%",
      }}
    >
      <span
        aria-hidden
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          flexShrink: 0,
          marginTop: 1,
          border: `2px solid ${checked ? "#9cc6e6" : "rgba(36,28,43,0.2)"}`,
          background: checked ? "#9cc6e6" : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked && <span style={{ color: "#241c2b", fontSize: "13px", fontWeight: 900 }}>✓</span>}
      </span>
      <span>
        <span
          style={{
            display: "block",
            color: "#241c2b",
            fontWeight: 700,
            margin: "0 0 2px",
            fontSize: "13px",
          }}
        >
          {label}
        </span>
        {sublabel && (
          <span
            style={{
              display: "block",
              color: "#5d5163",
              fontSize: "12px",
              lineHeight: 1.4,
            }}
          >
            {sublabel}
          </span>
        )}
      </span>
    </button>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      style={{
        background: "rgba(242,178,166,0.15)",
        border: "2px solid #241c2b",
        borderRadius: "0.75rem",
        padding: "10px 14px",
        color: "#a83a2a",
        fontSize: "13px",
        marginBottom: 16,
      }}
    >
      {children}
    </div>
  );
}

/** A small status pill: Pending (gold), Approved (green), Rejected/Declined (red). */
export function StatusPill({ status }: { status: string }) {
  const [label, color, bg] =
    status === "APPROVED"
      ? ["Approved", "#a6d9b9", "rgba(166,217,185,0.15)"]
      : status === "REJECTED" || status === "DECLINED"
        ? [status === "REJECTED" ? "Not Approved" : "Declined", "#f2b2a6", "rgba(242,178,166,0.15)"]
        : ["Pending", "#f2d184", "rgba(242,209,132,0.15)"];
  return (
    <span
      style={{
        background: bg,
        border: `1px solid ${color}55`,
        borderRadius: 999,
        padding: "2px 9px",
        color,
        fontSize: "10px",
        fontWeight: 800,
        letterSpacing: "0.05em",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}
