"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import {
  ChevronRight,
  FileText,
  GraduationCap,
  Info,
  KeyRound,
  LifeBuoy,
  LogOut,
  MapPin,
  Shield,
  Smartphone,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useActionState, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { deleteAccountAction, signOutAction } from "@/app/auth-actions";
import { ChangePasswordForm } from "@/client/components/auth-forms";
import { Field, Notice } from "@/client/components/auth-ui";
import { PageHeader } from "@/client/components/PageHeader";
import { Tutorial } from "@/client/components/Tutorial";
import { ME_QUERY, SET_SHARE_LOCATION, SHARE_LOCATION_QUERY } from "@/client/operations";
import { promptInstall, useInstallState, type InstallState } from "@/client/pwa";

// Settings, carried over from the old app. The Preferences toggles are left out until they do
// something. Change Password moved here from the placeholder home page, and Delete Account
// really deletes now (after the password).

const rowStyle: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "14px 16px",
  background: "none",
  border: "none",
  textAlign: "left",
  borderBottom: "1px solid rgba(255,255,255,0.05)",
  transition: "background 0.15s",
  color: "inherit",
  textDecoration: "none",
  font: "inherit",
};

/** A settings row's inside: the icon tile, the label and its note, and a chevron. */
function RowContent({
  icon: Icon,
  label,
  sublabel,
  color = "#22d3ee",
  danger,
  chevron = true,
}: {
  icon: LucideIcon;
  label: string;
  sublabel?: string;
  color?: string;
  danger?: boolean;
  chevron?: boolean;
}) {
  return (
    <>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "10px",
          background: danger ? "#ef444420" : `${color}18`,
          border: `1px solid ${danger ? "#ef444430" : `${color}30`}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={16} color={danger ? "#ef4444" : color} aria-hidden="true" />
      </div>
      <div style={{ flex: 1 }}>
        <p
          style={{
            color: danger ? "#fca5a5" : "white",
            fontWeight: 700,
            fontSize: "14px",
            margin: "0 0 1px",
          }}
        >
          {label}
        </p>
        {sublabel && (
          <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "11px", margin: 0 }}>{sublabel}</p>
        )}
      </div>
      {chevron && <ChevronRight size={16} color="rgba(255,255,255,0.25)" aria-hidden="true" />}
    </>
  );
}

const hover = {
  onMouseEnter: (e: React.MouseEvent<HTMLElement>) =>
    (e.currentTarget.style.background = "rgba(255,255,255,0.03)"),
  onMouseLeave: (e: React.MouseEvent<HTMLElement>) => (e.currentTarget.style.background = "none"),
};

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2
      style={{
        color: "rgba(255,255,255,0.3)",
        fontSize: "10px",
        fontWeight: 700,
        letterSpacing: "0.15em",
        padding: "16px 16px 8px",
        margin: 0,
      }}
    >
      {children}
    </h2>
  );
}

/** What the Install App row says, by where installing stands on this device. */
const INSTALL_NOTE: Record<InstallState, string> = {
  installed: "You're using the installed app",
  prompt: "Add BardFinder to your home screen",
  ios: "In Safari, tap Share, then Add to Home Screen",
  manual: "In your browser's menu, choose Install or Add to Home Screen",
};

/**
 * Privacy: Share My Location (off unless they turn it on). Off, where they are never leaves the
 * device; on, friends (and admins) see them on the map while the app is open.
 */
function PrivacySection() {
  const { data } = useQuery(SHARE_LOCATION_QUERY);
  const [setShare, { loading }] = useMutation(SET_SHARE_LOCATION, {
    refetchQueries: [{ query: SHARE_LOCATION_QUERY }],
  });
  const on = data?.shareLocation ?? false;
  return (
    <div style={card}>
      <SectionTitle>PRIVACY</SectionTitle>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={loading || !data}
        onClick={() => void setShare({ variables: { on: !on } })}
        style={{ ...rowStyle, cursor: "pointer" }}
        {...hover}
      >
        <RowContent
          icon={MapPin}
          label="Share My Location"
          sublabel={
            on
              ? "On: your friends see you on the map while the app is open"
              : "Off: only you see where you are"
          }
          color="#f472b6"
          chevron={false}
        />
        <span
          aria-hidden
          style={{
            width: 40,
            height: 22,
            borderRadius: 11,
            background: on ? "#22d3ee" : "rgba(255,255,255,0.15)",
            position: "relative",
            flexShrink: 0,
            transition: "background 0.2s",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 3,
              left: on ? 21 : 3,
              width: 16,
              height: 16,
              borderRadius: "50%",
              background: "white",
              transition: "left 0.2s",
            }}
          />
        </span>
      </button>
    </div>
  );
}

/** Install the app on this device, and the welcome tutorial again. */
function AppSection() {
  const install = useInstallState();
  const [tutorial, setTutorial] = useState(false);
  const installRow = (
    <RowContent
      icon={Smartphone}
      label={install === "installed" ? "App Installed" : "Install App"}
      sublabel={INSTALL_NOTE[install]}
      color="#22c55e"
      chevron={install === "prompt"}
    />
  );
  return (
    <div style={card}>
      <SectionTitle>APP</SectionTitle>
      {install === "prompt" ? (
        <button
          type="button"
          onClick={() => void promptInstall()}
          style={{ ...rowStyle, cursor: "pointer" }}
          {...hover}
        >
          {installRow}
        </button>
      ) : (
        <div style={rowStyle} data-testid="install-app">
          {installRow}
        </div>
      )}
      <button
        type="button"
        onClick={() => setTutorial(true)}
        style={{ ...rowStyle, cursor: "pointer" }}
        {...hover}
      >
        <RowContent
          icon={GraduationCap}
          label="Show Tutorial"
          sublabel="A quick tour of what you can do"
          color="#fbbf24"
        />
      </button>
      <Tutorial open={tutorial} onDone={() => setTutorial(false)} />
    </div>
  );
}

const card: CSSProperties = {
  background: "rgba(10,10,30,0.9)",
  border: "1px solid rgba(255,255,255,0.07)",
  borderRadius: "1.25rem",
  overflow: "hidden",
  marginBottom: 12,
};

export function SettingsScreen({
  contactEmail,
  passwordSaved,
}: {
  contactEmail: string;
  passwordSaved: boolean;
}) {
  const { data } = useQuery(ME_QUERY);
  const me = data?.me;
  const profile = me?.profile;
  const [changingPassword, setChangingPassword] = useState(false);
  const deleteDialog = useRef<HTMLDialogElement>(null);

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      <PageHeader title="Settings" />

      <div style={{ padding: "1rem 1rem 0" }}>
        {passwordSaved && (
          <div style={{ marginBottom: 12 }}>
            <Notice tone="success">Password saved. Other devices were signed out.</Notice>
          </div>
        )}

        {/* Account */}
        <div style={card}>
          <div style={{ padding: "16px" }}>
            <h2
              style={{
                color: "rgba(255,255,255,0.4)",
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                margin: "0 0 8px",
              }}
            >
              YOUR ACCOUNT
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                aria-hidden="true"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.4rem",
                  flexShrink: 0,
                }}
              >
                🎵
              </div>
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    color: "white",
                    fontWeight: 800,
                    margin: "0 0 2px",
                    fontFamily: "Poppins,sans-serif",
                  }}
                >
                  {profile?.playerName ?? " "}
                </p>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: 0 }}>
                  Level {profile?.level ?? 1} · {profile?.checkInCount ?? 0} shows attended
                </p>
                {me && (
                  <p
                    style={{
                      color: "rgba(255,255,255,0.3)",
                      fontSize: "11px",
                      margin: "4px 0 0",
                      overflowWrap: "anywhere",
                    }}
                  >
                    Signed in as {me.username ? `${me.username} · ` : ""}
                    {me.email}. Only you see this.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <PrivacySection />

        <AppSection />

        {/* Help */}
        <div style={card}>
          <SectionTitle>HELP</SectionTitle>
          <Link href="/help" style={rowStyle} {...hover}>
            <RowContent
              icon={LifeBuoy}
              label="Contact BardFinder"
              sublabel="Ask us to look at something, and follow your requests"
            />
          </Link>
        </div>

        {/* Legal */}
        <div style={card}>
          <SectionTitle>LEGAL &amp; COMMUNITY</SectionTitle>
          <Link href="/terms" style={rowStyle} {...hover}>
            <RowContent icon={FileText} label="Terms of Service" />
          </Link>
          <Link href="/privacy" style={rowStyle} {...hover}>
            <RowContent icon={Shield} label="Privacy Policy" />
          </Link>
          <Link href="/guidelines" style={rowStyle} {...hover}>
            <RowContent icon={Users} label="Community Guidelines" />
          </Link>
        </div>

        {/* About */}
        <div style={card}>
          <SectionTitle>ABOUT</SectionTitle>
          <div style={rowStyle}>
            <RowContent
              icon={Info}
              label="BardFinder"
              sublabel="Version 1.0.0 · Made with ❤️ in Toronto"
              color="#a855f7"
              chevron={false}
            />
          </div>
        </div>

        {/* Account actions */}
        <div style={card}>
          <SectionTitle>ACCOUNT</SectionTitle>
          <button
            type="button"
            aria-expanded={changingPassword}
            onClick={() => setChangingPassword((open) => !open)}
            style={{ ...rowStyle, cursor: "pointer" }}
            {...hover}
          >
            <RowContent icon={KeyRound} label="Change Password" chevron={!changingPassword} />
          </button>
          {changingPassword && (
            <div
              style={{ padding: "4px 16px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}
            >
              <ChangePasswordForm />
            </div>
          )}
          <form action={signOutAction}>
            <button type="submit" style={{ ...rowStyle, cursor: "pointer" }} {...hover}>
              <RowContent icon={LogOut} label="Log Out" />
            </button>
          </form>
          <button
            type="button"
            onClick={() => deleteDialog.current?.showModal()}
            style={{ ...rowStyle, cursor: "pointer" }}
            {...hover}
          >
            <RowContent
              icon={Trash2}
              label="Delete Account"
              sublabel="Permanently delete your account and data"
              danger
            />
          </button>
        </div>

        <p
          style={{
            color: "rgba(255,255,255,0.2)",
            fontSize: "11px",
            textAlign: "center",
            marginTop: 16,
            lineHeight: 1.6,
          }}
        >
          BardFinder · Toronto, Ontario, Canada
          <br />
          {contactEmail}
        </p>
      </div>

      <DeleteAccountDialog dialogRef={deleteDialog} />
    </div>
  );
}

/** Asks for the password before deleting; Cancel or Escape closes it. */
function DeleteAccountDialog({
  dialogRef,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
}) {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  // A new form (and so an empty password) each time it opens.
  const [opened, setOpened] = useState(0);
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-account-title"
      className="bf-dialog"
      onClose={() => setOpened((n) => n + 1)}
    >
      <form
        key={opened}
        action={action}
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
      >
        <h2
          id="delete-account-title"
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Delete Account?
        </h2>
        <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
          This deletes your character, points, coins, items, check-ins and RSVPs straight away. It
          can&apos;t be undone. Events you created stay up, without your name.
        </p>
        {state?.error && <Notice tone="error">{state.error}</Notice>}
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          helper="Enter your password to confirm."
        />
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={close} className="bf-button bf-button-outlined">
            Cancel
          </button>
          <button type="submit" disabled={pending} className="bf-button bf-button-danger">
            Delete
          </button>
        </div>
      </form>
    </dialog>
  );
}
