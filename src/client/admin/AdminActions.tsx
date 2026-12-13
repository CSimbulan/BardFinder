"use client";

import { useMutation } from "@apollo/client/react";
import {
  Ban,
  BadgeCheck,
  CalendarCheck,
  Coins,
  LogOut,
  ShieldCheck,
  Unlock,
  Eye,
  EyeOff,
  Flag,
  Mail,
  Pencil,
  RotateCcw,
  Trash2,
  XOctagon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import {
  ADMIN_ADJUST_BALANCE_MUTATION,
  ADMIN_DELETE_FOREVER_MUTATION,
  ADMIN_DELETE_MUTATION,
  ADMIN_EDIT_VENUE_MUTATION,
  ADMIN_FLAG_MUTATION,
  ADMIN_LIFT_SUSPENSION_MUTATION,
  ADMIN_RENEW_VENUE_MUTATION,
  ADMIN_RESTORE_ACCOUNT_MUTATION,
  ADMIN_RESTORE_MUTATION,
  ADMIN_REVEAL_EMAIL_MUTATION,
  ADMIN_SET_HELPER_MUTATION,
  ADMIN_SET_HIDDEN_MUTATION,
  ADMIN_SET_HOST_STAMP_MUTATION,
  ADMIN_SIGN_OUT_EVERYWHERE_MUTATION,
  ADMIN_SUSPEND_MUTATION,
} from "@/client/operations";
import { inputStyle } from "@/client/venues/form-ui";
import type { AdminRecordQuery } from "@/gql/graphql";
import type { AdminKind } from "@/lib/admin";

// The fix-it buttons on an admin page. Every one asks why; the reason goes in the admin log and,
// for changes to someone's stuff, in the notice they get. Helpers get Flag and Hide only.

type PageRecord = NonNullable<AdminRecordQuery["adminRecord"]>;
type Action =
  | "hide"
  | "show"
  | "edit"
  | "renew"
  | "flag"
  | "email"
  | "delete"
  | "restore"
  | "forever"
  | "balance"
  | "stamp"
  | "helper"
  | "signout"
  | "suspend"
  | "lift"
  | "unleave";

const NOUN: Record<AdminKind, string> = {
  venue: "venue",
  show: "show",
  player: "player",
  band: "band page",
};

export function AdminActions({
  record,
  kind,
  owner,
  onDone,
}: {
  record: PageRecord;
  kind: AdminKind;
  owner: boolean;
  onDone: (message: string) => void;
}) {
  const [open, setOpen] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [typedName, setTypedName] = useState("");
  const [amount, setAmount] = useState("");
  const [gems, setGems] = useState(false);
  const [days, setDays] = useState("7");
  const has = (flag: string) => record.flags.includes(flag);
  const router = useRouter();
  const v = record.venueFields;
  const [edit, setEdit] = useState({
    name: v?.name ?? "",
    address: v?.address ?? "",
    phone: v?.phone ?? "",
    website: v?.website ?? "",
    instagram: v?.instagram ?? "",
    pin: v ? `${v.latitude}, ${v.longitude}` : "",
  });

  const [setHidden, hiding] = useMutation(ADMIN_SET_HIDDEN_MUTATION);
  const [editVenue, editing] = useMutation(ADMIN_EDIT_VENUE_MUTATION);
  const [renew, renewing] = useMutation(ADMIN_RENEW_VENUE_MUTATION);
  const [flag, flagging] = useMutation(ADMIN_FLAG_MUTATION);
  const [reveal, revealing] = useMutation(ADMIN_REVEAL_EMAIL_MUTATION);
  const [softDelete, deleting] = useMutation(ADMIN_DELETE_MUTATION);
  const [restore, restoring] = useMutation(ADMIN_RESTORE_MUTATION);
  const [destroy, destroying] = useMutation(ADMIN_DELETE_FOREVER_MUTATION);
  const [adjust, adjusting] = useMutation(ADMIN_ADJUST_BALANCE_MUTATION);
  const [stamp, stamping] = useMutation(ADMIN_SET_HOST_STAMP_MUTATION);
  const [helper, helping] = useMutation(ADMIN_SET_HELPER_MUTATION);
  const [signOut, signingOut] = useMutation(ADMIN_SIGN_OUT_EVERYWHERE_MUTATION);
  const [suspend, suspending] = useMutation(ADMIN_SUSPEND_MUTATION);
  const [lift, lifting] = useMutation(ADMIN_LIFT_SUSPENSION_MUTATION);
  const [restoreAccount, restoringAccount] = useMutation(ADMIN_RESTORE_ACCOUNT_MUTATION);
  const busy = [
    restoringAccount,
    adjusting,
    stamping,
    helping,
    signingOut,
    suspending,
    lifting,
    hiding,
    editing,
    renewing,
    flagging,
    revealing,
    deleting,
    restoring,
    destroying,
  ].some((m) => m.loading);

  const choose = (action: Action) => {
    setOpen(open === action ? null : action);
    setReason("");
    setTypedName("");
    setProblem(null);
  };

  const run = async () => {
    setProblem(null);
    try {
      const id = record.id;
      if (open === "hide" || open === "show") {
        await setHidden({ variables: { kind, id, hidden: open === "hide", reason } });
        onDone(
          open === "hide" ? "Hidden. They've been told." : "Back on the app. They've been told.",
        );
      } else if (open === "edit") {
        const [lat, lng] = edit.pin.split(",").map((n) => Number(n.trim()));
        await editVenue({
          variables: {
            id,
            reason,
            name: edit.name,
            address: edit.address,
            phone: edit.phone,
            website: edit.website,
            instagram: edit.instagram,
            latitude: lat,
            longitude: lng,
          },
        });
        onDone("Saved. The manager has been told.");
      } else if (open === "renew") {
        await renew({ variables: { id, reason } });
        onDone("Marked as checked and open today.");
      } else if (open === "flag") {
        await flag({ variables: { kind, id, note: reason } });
        onDone("Flagged for an admin.");
      } else if (open === "delete") {
        const result = await softDelete({ variables: { kind, id, reason } });
        const when = result.data?.adminDelete
          ? new Date(result.data.adminDelete).toLocaleDateString("en-CA", { dateStyle: "long" })
          : "in 30 days";
        onDone(`Hidden. It'll be deleted on ${when} unless you restore it.`);
      } else if (open === "restore") {
        await restore({ variables: { kind, id, reason } });
        onDone("Restored. They've been told.");
      } else if (open === "forever") {
        if (typedName.trim() !== record.title.trim()) {
          setProblem(`Type “${record.title}” exactly to confirm`);
          return;
        }
        const result = await destroy({ variables: { kind, id, reason } });
        if (result.data?.adminDeleteForever) {
          router.push("/admin");
          return;
        }
        onDone("It came from a venue list, so it's kept hidden with nobody running it.");
      } else if (open === "balance") {
        const result = await adjust({
          variables: { userId: id, reason, gems, amount: Number(amount) },
        });
        onDone(
          `Done. They now have ${result.data?.adminAdjustBalance ?? "?"} ${gems ? "gems" : "points"}.`,
        );
      } else if (open === "stamp") {
        await stamp({ variables: { userId: id, reason, on: !has("Approved host") } });
        onDone("Done. They've been told.");
      } else if (open === "helper") {
        await helper({ variables: { userId: id, reason, on: !has("Helper") } });
        onDone("Done. They've been told.");
      } else if (open === "signout") {
        await signOut({ variables: { userId: id, reason } });
        onDone("Signed out everywhere (within 5 minutes).");
      } else if (open === "suspend") {
        await suspend({
          variables: { userId: id, reason, days: days === "lifted" ? null : Number(days) },
        });
        onDone("Suspended and signed out. They've been emailed why.");
      } else if (open === "lift") {
        await lift({ variables: { userId: id, reason } });
        onDone("They can sign in again. They've been emailed.");
      } else if (open === "unleave") {
        await restoreAccount({ variables: { userId: id, reason } });
        onDone("Restored. They can sign in again and have been emailed.");
      } else if (open === "email") {
        const result = await reveal({ variables: { userId: id, reason } });
        setEmail(result.data?.adminRevealEmail ?? null);
        onDone("Shown. This was logged.");
        setOpen(null);
        return;
      }
      setOpen(null);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "That didn't work");
    }
  };

  const deletingNow = record.flags.some((f) => f.startsWith("Deleting"));
  const things = kind !== "player";
  const buttons: [Action, ReactNode, string][] = [];
  const add = (on: boolean, action: Action, icon: ReactNode, label: string) => {
    if (on) buttons.push([action, icon, label]);
  };
  add(things && !deletingNow && !record.hidden, "hide", <EyeOff size={16} aria-hidden />, "Hide");
  add(
    things && !deletingNow && record.hidden && owner,
    "show",
    <Eye size={16} aria-hidden />,
    "Put back",
  );
  add(kind === "venue" && owner, "edit", <Pencil size={16} aria-hidden />, "Edit details");
  add(kind === "venue" && owner, "renew", <CalendarCheck size={16} aria-hidden />, "Still open");
  add(kind === "player" && owner, "email", <Mail size={16} aria-hidden />, "Show email");
  const leaving = record.flags.some((f) => f.endsWith("(they asked)"));
  const player = kind === "player" && owner && !has("Admin") && !leaving;
  add(
    kind === "player" && owner && leaving,
    "unleave",
    <RotateCcw size={16} aria-hidden />,
    "Restore account",
  );
  add(player, "balance", <Coins size={16} aria-hidden />, "Points / gems");
  add(
    player,
    "stamp",
    <BadgeCheck size={16} aria-hidden />,
    has("Approved host") ? "Take host stamp" : "Give host stamp",
  );
  add(
    player && !has("Suspended"),
    "helper",
    <ShieldCheck size={16} aria-hidden />,
    has("Helper") ? "Turn Helper off" : "Make Helper",
  );
  add(player, "signout", <LogOut size={16} aria-hidden />, "Sign out everywhere");
  add(player && !has("Suspended"), "suspend", <Ban size={16} aria-hidden />, "Suspend");
  add(player && has("Suspended"), "lift", <Unlock size={16} aria-hidden />, "Lift suspension");
  add(true, "flag", <Flag size={16} aria-hidden />, owner ? "Flag" : "Flag for an admin");
  add(things && owner && !deletingNow, "delete", <Trash2 size={16} aria-hidden />, "Delete");
  add(things && owner && deletingNow, "restore", <RotateCcw size={16} aria-hidden />, "Restore");
  add(things && owner, "forever", <XOctagon size={16} aria-hidden />, "Delete forever");

  const PROMPT: Record<Action, string> = {
    hide: `Why hide this ${NOUN[kind]}? They'll see this reason.`,
    show: "Why put it back? They'll see this reason.",
    edit: "Why the change? The manager will see this reason.",
    renew: "How did you check? (e.g. called them, their Instagram posted this week)",
    flag: "What should an admin look at?",
    email: "Why do you need their email? This is logged.",
    delete: `Why delete this ${NOUN[kind]}? It's hidden now and gone in 30 days unless restored. They'll see this reason.`,
    restore: "Why restore it? They'll see this reason.",
    forever: "Why delete it for good, right now? This can't be undone.",
    balance: "Why? They'll see this reason.",
    stamp: "Why? They'll see this reason.",
    helper: "Why? This is logged.",
    signout: "Why? (e.g. they asked, lost phone) This is logged.",
    suspend: "Why suspend them? They're emailed this reason.",
    lift: "Why lift it? They're emailed this reason.",
    unleave:
      "Why restore it? (e.g. they emailed us on Dec 14 from their account's address) This is logged.",
  };

  return (
    <section style={{ marginBottom: 14 }}>
      <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
        Actions
      </h2>
      <div className="h-stk" style={{ padding: "12px 14px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {buttons.map(([action, icon, label]) => (
            <button
              key={action}
              type="button"
              className="h-chip"
              aria-pressed={open === action}
              onClick={() => choose(action)}
              style={{ gap: 6 }}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {email && (
          <p style={{ margin: "10px 0 0", fontWeight: 700, wordBreak: "break-all" }}>
            Email: {email}
          </p>
        )}

        {open && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run();
            }}
            style={{ marginTop: 12, display: "grid", gap: 8 }}
          >
            {open === "edit" &&
              (
                [
                  ["name", "Name"],
                  ["address", "Address"],
                  ["phone", "Phone"],
                  ["website", "Website"],
                  ["instagram", "Instagram"],
                  ["pin", "Pin (latitude, longitude)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} style={{ fontSize: 12, fontWeight: 700 }}>
                  {label}
                  <input
                    value={edit[key]}
                    onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                    style={{ ...inputStyle, marginTop: 4 }}
                  />
                </label>
              ))}
            {open === "balance" && (
              <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
                <label style={{ fontSize: 12, fontWeight: 700, flex: 1 }}>
                  Amount (negative takes away)
                  <input
                    type="number"
                    step={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                  />
                </label>
                <label style={{ fontSize: 12, fontWeight: 700, flex: 1 }}>
                  Of
                  <select
                    value={gems ? "gems" : "points"}
                    onChange={(e) => setGems(e.target.value === "gems")}
                    style={{ ...inputStyle, marginTop: 4 }}
                  >
                    <option value="points">Points</option>
                    <option value="gems">Gems</option>
                  </select>
                </label>
              </div>
            )}
            {open === "suspend" && (
              <label style={{ fontSize: 12, fontWeight: 700 }}>
                For how long
                <select
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  style={{ ...inputStyle, marginTop: 4 }}
                >
                  <option value="1">1 day</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                  <option value="lifted">Until lifted</option>
                </select>
              </label>
            )}
            {open === "forever" && (
              <label style={{ fontSize: 12, fontWeight: 700, color: "#a8436b" }}>
                Type “{record.title}” to confirm
                <input
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  style={{ ...inputStyle, marginTop: 4 }}
                />
              </label>
            )}
            <label style={{ fontSize: 12, fontWeight: 700 }}>
              {PROMPT[open]}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                required
                minLength={3}
                maxLength={500}
                style={{ ...inputStyle, marginTop: 4, resize: "vertical" }}
              />
            </label>
            {problem && (
              <p role="alert" style={{ margin: 0, color: "#a8436b", fontWeight: 700 }}>
                {problem}
              </p>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="h-btn h-btn--cream"
                onClick={() => setOpen(null)}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button type="submit" className="h-btn" disabled={busy} style={{ flex: 1 }}>
                {busy ? "Saving…" : "Confirm"}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

/** What's been done to it: who, when, why, and what changed. */
export function AdminLog({ log }: { log: PageRecord["log"] }) {
  return (
    <section style={{ marginBottom: 14 }}>
      <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
        Admin log
      </h2>
      <div className="h-stk" style={{ padding: "4px 14px" }}>
        {log.length === 0 && <p style={{ margin: "8px 0", color: "#5d5163" }}>Nothing yet.</p>}
        {log.map((entry) => (
          <div key={entry.id} style={{ padding: "9px 0", borderTop: "1px solid #241c2b22" }}>
            <p style={{ margin: 0, fontWeight: 700 }}>
              {entry.action}
              {entry.open && " (waiting)"}
            </p>
            <p style={{ margin: "2px 0", fontSize: 13 }}>{entry.reason}</p>
            {entry.changes.map((c) => (
              <p key={c} style={{ margin: 0, fontSize: 12, color: "#5d5163" }}>
                {c}
              </p>
            ))}
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#5d5163" }}>
              {entry.by} · {new Date(entry.at).toLocaleString("en-CA")}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
