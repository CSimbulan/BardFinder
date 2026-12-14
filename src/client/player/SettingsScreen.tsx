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
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { deleteAccountAction, signOutAction } from "@/app/auth-actions";
import { ChangePasswordForm } from "@/client/components/auth-forms";
import { Field, Notice } from "@/client/components/auth-ui";
import { PageHeader } from "@/client/components/PageHeader";
import { Tutorial } from "@/client/components/Tutorial";
import {
  FRIEND_NAMES_QUERY,
  LOCATION_SHARING_QUERY,
  MANAGED_VENUES_QUERY,
  ME_QUERY,
  SET_LOCATION_AUDIENCE,
  SET_SHARE_LOCATION,
  SHARE_LOCATION_QUERY,
} from "@/client/operations";
import { promptInstall, useInstallState, type InstallState } from "@/client/pwa";
import { endsAt, SHARE_MINUTES, type ShareMinutes } from "@/lib/location-sharing";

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
  borderBottom: "2px solid #241c2b",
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
  color = "#2f6584",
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
          background: danger ? "#f2b2a6" : `${color}18`,
          border: `1px solid ${danger ? "#241c2b" : `${color}30`}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={16} color={danger ? "#a83a2a" : color} aria-hidden="true" />
      </div>
      <div style={{ flex: 1 }}>
        <p
          style={{
            color: danger ? "#a83a2a" : "#241c2b",
            fontWeight: 700,
            fontSize: "14px",
            margin: "0 0 1px",
          }}
        >
          {label}
        </p>
        {sublabel && <p style={{ color: "#241c2b", fontSize: "11px", margin: 0 }}>{sublabel}</p>}
      </div>
      {chevron && <ChevronRight size={16} color="#5d5163" aria-hidden="true" />}
    </>
  );
}

const hover = {
  onMouseEnter: (e: React.MouseEvent<HTMLElement>) =>
    (e.currentTarget.style.background = "rgba(36,28,43,0.03)"),
  onMouseLeave: (e: React.MouseEvent<HTMLElement>) => (e.currentTarget.style.background = "none"),
};

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2
      style={{
        color: "#5d5163",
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

const SHARE_LABELS: Record<ShareMinutes, string> = { 15: "15 Min", 30: "30 Min", 60: "1 Hour" };

/** A pill button in a row of choices (Share For, Who Can See Me). */
function Choice({
  selected,
  onClick,
  disabled,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      style={{
        font: "inherit",
        padding: "6px 12px",
        borderRadius: 999,
        border: "2px solid #241c2b",
        background: selected ? "#2f6584" : "#fbf4e3",
        color: selected ? "#fff" : "#241c2b",
        fontWeight: 700,
        fontSize: 12,
        cursor: disabled ? "default" : "pointer",
      }}
    >
      {children}
    </button>
  );
}

const subheading: CSSProperties = {
  color: "#241c2b",
  fontWeight: 700,
  fontSize: 12,
  margin: "0 0 6px",
};

/**
 * Privacy: Share My Location (off unless they turn it on, and always for 15, 30 or 60 minutes).
 * Off, where they are never leaves the device, though the map and check-ins still use it there.
 * On, only friends see them (all, or the ones they pick): never other players or admins.
 */
function PrivacySection() {
  const refetchQueries = [{ query: LOCATION_SHARING_QUERY }, { query: SHARE_LOCATION_QUERY }];
  const { data } = useQuery(LOCATION_SHARING_QUERY);
  const { data: friendsData } = useQuery(FRIEND_NAMES_QUERY);
  const [setShare, { loading }] = useMutation(SET_SHARE_LOCATION, { refetchQueries });
  const [setAudience, { loading: savingAudience }] = useMutation(SET_LOCATION_AUDIENCE, {
    refetchQueries,
    awaitRefetchQueries: true,
  });
  const [minutes, setMinutes] = useState<ShareMinutes>(30);
  const now = useNow();
  const sharing = data?.locationSharing;
  const on = !!sharing?.on && !!sharing.until && new Date(sharing.until).getTime() > now;
  const friends = friendsData?.friends ?? [];
  // Ticks show at once; the server's list takes over once it has answered.
  const [picked, setPicked] = useState<string[] | null>(null);
  const chosen = new Set(picked ?? sharing?.friendIds ?? []);

  const start = (m: ShareMinutes) => {
    setMinutes(m);
    void setShare({ variables: { on: true, minutes: m } });
  };
  const pickFriend = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked([...next]);
    void setAudience({ variables: { audience: "CHOSEN", friendIds: [...next] } }).finally(() =>
      setPicked(null),
    );
  };
  const viewers = sharing?.viewers ?? 0;

  return (
    <div style={card}>
      <SectionTitle>PRIVACY</SectionTitle>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={loading || !data}
        onClick={() => void setShare({ variables: on ? { on: false } : { on: true, minutes } })}
        style={{ ...rowStyle, cursor: "pointer" }}
        {...hover}
      >
        <RowContent
          icon={MapPin}
          label="Share My Location"
          sublabel={
            on
              ? `On until ${endsAt(sharing!.until!)}: ${
                  viewers === 1 ? "1 friend sees" : `${viewers} friends see`
                } you on the map`
              : "Off: hidden from other players and friends"
          }
          color="#a8436b"
          chevron={false}
        />
        <span
          aria-hidden
          style={{
            width: 40,
            height: 22,
            borderRadius: 11,
            background: on ? "#9cc6e6" : "rgba(36,28,43,0.15)",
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
              background: "#fbf4e3",
              transition: "left 0.2s",
            }}
          />
        </span>
      </button>
      <div style={{ padding: "12px 16px", borderBottom: "2px solid #241c2b" }}>
        <p style={subheading}>Share For</p>
        <div role="group" aria-label="Share For" style={{ display: "flex", gap: 6 }}>
          {SHARE_MINUTES.map((m) => (
            <Choice
              key={m}
              selected={minutes === m}
              disabled={loading}
              onClick={() => (on ? start(m) : setMinutes(m))}
            >
              {SHARE_LABELS[m]}
            </Choice>
          ))}
        </div>
        <p style={{ color: "#5d5163", fontSize: 11, margin: "6px 0 0" }}>
          {on
            ? "Pick a time to restart the timer from now."
            : "Sharing turns itself off when the time is up."}
        </p>
      </div>
      <div style={{ padding: "12px 16px", borderBottom: "2px solid #241c2b" }}>
        <p style={subheading}>Who Can See Me</p>
        <div role="group" aria-label="Who Can See Me" style={{ display: "flex", gap: 6 }}>
          <Choice
            selected={sharing?.audience !== "CHOSEN"}
            disabled={savingAudience || !data}
            onClick={() => void setAudience({ variables: { audience: "ALL", friendIds: [] } })}
          >
            All Friends
          </Choice>
          <Choice
            selected={sharing?.audience === "CHOSEN"}
            disabled={savingAudience || !data}
            onClick={() =>
              void setAudience({ variables: { audience: "CHOSEN", friendIds: [...chosen] } })
            }
          >
            Only Friends I Pick
          </Choice>
        </div>
        {sharing?.audience === "CHOSEN" && (
          <div style={{ marginTop: 10 }}>
            {friends.length === 0 ? (
              <p style={{ color: "#5d5163", fontSize: 12, margin: 0 }}>
                You have no friends to pick yet.
              </p>
            ) : (
              friends.map((f) => (
                <label
                  key={f.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 0",
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={chosen.has(f.id)}
                    onChange={() => pickFriend(f.id)}
                    style={{ width: 18, height: 18, accentColor: "#2f6584" }}
                  />
                  {f.playerName}
                </label>
              ))
            )}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, padding: "12px 16px" }}>
        <Shield size={16} color="#2f6584" aria-hidden="true" style={{ flexShrink: 0 }} />
        <p style={{ color: "#241c2b", fontSize: 11, margin: 0 }}>
          Only friends you share with can ever see where you are: never other players or BardFinder
          admins. Turning sharing off only hides you from people. The app still uses your
          phone&apos;s location on this device for the map and check-ins, and doesn&apos;t save it.
        </p>
      </div>
    </div>
  );
}

/** The time now, updated every 15 seconds (for timers running out). */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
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
      color="#2f7048"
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
          color="#8a6410"
        />
      </button>
      <Tutorial open={tutorial} onDone={() => setTutorial(false)} />
    </div>
  );
}

const card: CSSProperties = {
  background: "rgba(251,244,227,0.9)",
  border: "2px solid #241c2b",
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
                color: "#5d5163",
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
                  background: "#9cc6e6",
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
                    color: "#241c2b",
                    fontWeight: 800,
                    margin: "0 0 2px",
                    fontFamily: "'Space Mono', monospace",
                  }}
                >
                  {profile?.playerName ?? " "}
                </p>
                <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
                  Level {profile?.level ?? 1} · {profile?.checkInCount ?? 0} shows attended
                </p>
                {me && (
                  <p
                    style={{
                      color: "#5d5163",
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
              color="#5a4a94"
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
            <div style={{ padding: "4px 16px 16px", borderBottom: "2px solid #241c2b" }}>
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
            color: "#5d5163",
            fontSize: "11px",
            textAlign: "center",
            marginTop: 16,
            lineHeight: 1.6,
          }}
        >
          BardFinder · Toronto, Ontario, Canada
          <br />
          <a href={`mailto:${contactEmail}`} style={{ color: "#2f6584" }}>
            {contactEmail}
          </a>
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
  const { data: managed } = useQuery(MANAGED_VENUES_QUERY, { fetchPolicy: "cache-and-network" });
  const venues = managed?.managedVenues ?? [];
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
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Delete Account?
        </h2>
        <p style={{ color: "#241c2b", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
          Your account, character, points, coins, items, check-ins and RSVPs are deleted, and
          you&apos;re signed out. Events you created stay up, without your name. We keep a copy for
          30 days in case you change your mind: email us within that time to restore it.
        </p>
        {venues.length > 0 && <VenueChoices venues={venues} />}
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

/** What happens to each venue the player runs; Leave to Admin unless they pick otherwise. */
function VenueChoices({ venues }: { venues: { id: string; name: string }[] }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 10 }}>
      <legend
        style={{ color: "#241c2b", fontSize: "13px", fontWeight: 700, padding: 0, marginBottom: 4 }}
      >
        Your Venues
      </legend>
      <p style={{ color: "#5d5163", fontSize: "12px", lineHeight: 1.5, margin: 0 }}>
        Choose what happens to each venue you run. Left to an admin, it comes off the map and an
        admin keeps it, gives it to someone else or removes it within a week. We&apos;ll email you,
        so you can ask for it back.
      </p>
      {venues.map((v) => (
        <label
          key={v.id}
          style={{ display: "grid", gap: 4, color: "#241c2b", fontSize: "13px", fontWeight: 700 }}
        >
          {v.name}
          <select name={`venue:${v.id}`} defaultValue="ADMIN" style={selectStyle}>
            <option value="ADMIN">Leave to Admin</option>
            <option value="KEEP">Keep on Map Without Me</option>
            <option value="DELETE">Delete Venue</option>
          </select>
        </label>
      ))}
    </fieldset>
  );
}

const selectStyle = {
  width: "100%",
  padding: "9px 10px",
  borderRadius: "0.75rem",
  border: "1.5px solid rgba(36,28,43,0.25)",
  background: "#fffaf0",
  color: "#241c2b",
  fontSize: "13px",
  fontWeight: 400,
} as const;
