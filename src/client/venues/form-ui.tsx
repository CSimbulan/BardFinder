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
  border: "1px solid rgba(34,211,238,0.3)",
  background: "#1e293b",
  color: "white",
  colorScheme: "dark",
  fontSize: "14px",
  outline: "none",
  boxSizing: "border-box",
};

export const labelStyle: CSSProperties = {
  color: "rgba(255,255,255,0.6)",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  marginBottom: 4,
  display: "block",
};

export const cardStyle: CSSProperties = {
  background: "rgba(10,10,30,0.85)",
  border: "1px solid rgba(34,211,238,0.2)",
  borderRadius: "1.25rem",
  padding: "1.5rem",
  marginBottom: 14,
};

export const sectionTitle: CSSProperties = {
  color: "white",
  fontFamily: "Poppins,sans-serif",
  fontWeight: 800,
  fontSize: "1rem",
  margin: "0 0 4px",
};

/** The cyan-to-blue pill the old forms used for their main button. */
export function gradientButton(enabled: boolean): CSSProperties {
  return {
    width: "100%",
    padding: "13px",
    background: enabled ? "linear-gradient(135deg,#0891b2,#2563eb)" : "rgba(255,255,255,0.1)",
    border: "none",
    borderRadius: 999,
    color: "white",
    fontWeight: 800,
    fontSize: "15px",
    cursor: enabled ? "pointer" : "not-allowed",
    fontFamily: "Poppins,sans-serif",
    opacity: enabled ? 1 : 0.5,
  };
}

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      {children}
      {hint && (
        <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "11px", margin: "4px 0 0" }}>
          {hint}
        </p>
      )}
    </div>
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
        background: checked ? "rgba(34,211,238,0.08)" : "rgba(255,255,255,0.02)",
        border: `1px solid ${checked ? "rgba(34,211,238,0.4)" : "rgba(255,255,255,0.08)"}`,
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
          border: `2px solid ${checked ? "#22d3ee" : "rgba(255,255,255,0.2)"}`,
          background: checked ? "#0e7490" : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked && <span style={{ color: "white", fontSize: "13px", fontWeight: 900 }}>✓</span>}
      </span>
      <span>
        <span
          style={{
            display: "block",
            color: "white",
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
              color: "rgba(255,255,255,0.5)",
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
        background: "rgba(239,68,68,0.15)",
        border: "1px solid rgba(239,68,68,0.4)",
        borderRadius: "0.75rem",
        padding: "10px 14px",
        color: "#fca5a5",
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
      ? ["Approved", "#86efac", "rgba(34,197,94,0.15)"]
      : status === "REJECTED" || status === "DECLINED"
        ? [status === "REJECTED" ? "Not Approved" : "Declined", "#fca5a5", "rgba(239,68,68,0.15)"]
        : ["Pending", "#fde68a", "rgba(251,191,36,0.15)"];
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
