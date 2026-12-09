// Building blocks for the sign-in, sign-up and password screens, in the onboarding screen's
// style: the same backdrop, glass card, gradient button and the app's dark inputs. Server
// components can use them (Field's useId works on both sides).
import Link from "next/link";
import { useId, type CSSProperties, type ReactNode } from "react";
import { LogoMark, OnboardingBackdrop, Wordmark } from "./brand-art";

/** The onboarding screen's main button (gradient, Poppins). Works on <button> and <Link>. */
export const primaryButtonStyle: CSSProperties = {
  width: "100%",
  padding: "16px",
  background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
  color: "white",
  border: "none",
  borderRadius: "1rem",
  fontSize: "1rem",
  fontWeight: 800,
  cursor: "pointer",
  boxShadow: "0 8px 32px rgba(34,211,238,0.35), inset 0 1px 0 rgba(255,255,255,0.2)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 12,
  fontFamily: "Poppins,sans-serif",
  letterSpacing: "0.02em",
  transition: "all 0.2s",
  textDecoration: "none",
  boxSizing: "border-box",
};

/** A quieter companion to the main button, in the app's ghost style. */
export const secondaryButtonStyle: CSSProperties = {
  ...primaryButtonStyle,
  padding: "14px",
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.12)",
  boxShadow: "none",
  fontSize: "0.95rem",
};

/** Field labels, as on the old app's forms (small, spaced capitals). */
export const labelStyle: CSSProperties = {
  color: "rgba(255,255,255,0.5)",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  marginBottom: 4,
  display: "block",
  textTransform: "uppercase",
  textAlign: "left",
};

/** The onboarding backdrop with the logo and a glass card holding `children`. */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <OnboardingBackdrop>
      <main
        className="page-enter"
        style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 420 }}
      >
        <Link
          href="/"
          aria-label="BardFinder home"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginBottom: 20,
            textDecoration: "none",
          }}
        >
          <LogoMark size={56} />
          <Wordmark as="div" />
        </Link>
        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            backdropFilter: "blur(12px)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "1.25rem",
            padding: "20px",
            textAlign: "left",
          }}
        >
          <h1
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 800,
              color: "white",
              margin: "0 0 4px",
              fontSize: "1.25rem",
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              style={{
                color: "rgba(255,255,255,0.45)",
                fontSize: "13px",
                margin: "0 0 16px",
                lineHeight: 1.5,
              }}
            >
              {subtitle}
            </p>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              marginTop: subtitle ? 0 : 12,
            }}
          >
            {children}
          </div>
        </div>
      </main>
    </OnboardingBackdrop>
  );
}

/** Error and success notes, in the old app's colours. */
export function Notice({
  tone,
  children,
}: {
  tone: "error" | "success" | "info";
  children: ReactNode;
}) {
  const colors = {
    error: {
      background: "rgba(239,68,68,0.15)",
      border: "1px solid rgba(239,68,68,0.4)",
      color: "#fca5a5",
    },
    success: {
      background: "rgba(34,197,94,0.15)",
      border: "1px solid rgba(34,197,94,0.3)",
      color: "#86efac",
    },
    info: {
      background: "rgba(34,211,238,0.1)",
      border: "1px solid rgba(34,211,238,0.3)",
      color: "#a5f3fc",
    },
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      style={{
        ...colors,
        borderRadius: "0.75rem",
        padding: "10px 14px",
        fontSize: "13px",
        lineHeight: 1.5,
      }}
    >
      {children}
    </div>
  );
}

/** Links under a form ("Forgot Password?", "Create Account"). */
export function AuthLinks({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 8,
        fontSize: "13px",
      }}
    >
      {children}
    </div>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} style={{ color: "#22d3ee", fontWeight: 700, textDecoration: "none" }}>
      {children}
    </Link>
  );
}

/** A labelled dark input. */
export function Field({
  label,
  helper,
  ...input
}: { label: string; helper?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  // Unique per field: a page can hold two forms with an "email" field (Sign In and dev sign-in).
  const id = useId();
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      <input
        id={id}
        className="dark-input"
        aria-describedby={helper ? `${id}-help` : undefined}
        {...input}
      />
      {helper && (
        <p
          id={`${id}-help`}
          style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: "6px 0 0" }}
        >
          {helper}
        </p>
      )}
    </div>
  );
}
