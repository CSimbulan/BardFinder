// Building blocks for the sign-in, sign-up and password screens in the H style: paper backdrop,
// cream ink-outlined card, butter button and outlined inputs. Server
// components can use them (Field's useId works on both sides).
import Link from "next/link";
import { useId, type CSSProperties, type ReactNode } from "react";
import { LogoMark, OnboardingBackdrop, Wordmark } from "./brand-art";

/** The onboarding screen's main button (H style, Space Mono). Works on <button> and <Link>. */
export const primaryButtonStyle: CSSProperties = {
  width: "100%",
  minHeight: 52,
  padding: "12px 16px",
  background: "#f2d184",
  color: "#241c2b",
  border: "2.5px solid #241c2b",
  borderRadius: 12,
  boxShadow: "0 3px 0 #241c2b",
  fontSize: "1rem",
  fontWeight: 700,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  fontFamily: "'Space Mono', monospace",
  textDecoration: "none",
  boxSizing: "border-box",
};

/** The quieter companion: the same sticker in cream. */
export const secondaryButtonStyle: CSSProperties = {
  ...primaryButtonStyle,
  background: "#fbf4e3",
};

/** Field labels, as on the old app's forms (small, spaced capitals). */
export const labelStyle: CSSProperties = {
  color: "#5d5163",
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
        <div className="h-stk" style={{ padding: "20px", textAlign: "left" }}>
          <h1
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 800,
              color: "#241c2b",
              margin: "0 0 4px",
              fontSize: "1.25rem",
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              style={{
                color: "#5d5163",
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
    error: { background: "#f2b2a6" },
    success: { background: "#a6d9b9" },
    info: { background: "#9cc6e6" },
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      style={{
        ...colors,
        color: "#241c2b",
        border: "2px solid #241c2b",
        borderRadius: 10,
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
    <Link
      href={href}
      style={{
        color: "#241c2b",
        fontWeight: 700,
        textDecoration: "underline",
        textUnderlineOffset: 3,
      }}
    >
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
        <p id={`${id}-help`} style={{ color: "#5d5163", fontSize: "12px", margin: "6px 0 0" }}>
          {helper}
        </p>
      )}
    </div>
  );
}
