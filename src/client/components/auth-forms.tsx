"use client";

import { useActionState, useState, useTransition } from "react";
import {
  changePasswordAction,
  devSignInAction,
  forgotPasswordAction,
  resendVerificationAction,
  resetPasswordAction,
  signInWithPassword,
  signUpAction,
  type FormState,
} from "@/app/auth-actions";
import { Field, Notice, primaryButtonStyle, secondaryButtonStyle } from "./auth-ui";

const PASSWORD_HELP = "At least 8 characters.";

function Messages({ state }: { state: FormState }) {
  if (state?.error) return <Notice tone="error">{state.error}</Notice>;
  if (state?.message) return <Notice tone="success">{state.message}</Notice>;
  return null;
}

function Submit({
  pending,
  children,
  secondary,
}: {
  pending: boolean;
  children: string;
  secondary?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      style={{
        ...(secondary ? secondaryButtonStyle : primaryButtonStyle),
        opacity: pending ? 0.7 : 1,
        cursor: pending ? "not-allowed" : "pointer",
      }}
    >
      {children}
    </button>
  );
}

const formStyle = { display: "flex", flexDirection: "column", gap: 14 } as const;

export function SignInForm({ next }: { next: string | null }) {
  const [state, action, pending] = useActionState(signInWithPassword, null);
  return (
    <form action={action} style={formStyle}>
      <Messages state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        label="Email or Username"
        name="login"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        defaultValue={state?.values?.login}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <Submit pending={pending}>Sign In</Submit>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, null);
  return (
    <form action={action} style={formStyle}>
      <Messages state={state} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state?.values?.email}
        helper="Never shown to other players."
      />
      <Field
        label="Username"
        name="username"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        minLength={3}
        maxLength={20}
        defaultValue={state?.values?.username}
        helper="3–20 letters, numbers or _. For signing in; other players see your player name instead."
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        helper={PASSWORD_HELP}
      />
      <Submit pending={pending}>Create Account</Submit>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, null);
  return (
    <form action={action} style={formStyle}>
      <Messages state={state} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state?.values?.email}
      />
      <Submit pending={pending}>Send Reset Link</Submit>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction.bind(null, token), null);
  return (
    <form action={action} style={formStyle}>
      <Messages state={state} />
      <Field
        label="New Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        helper={PASSWORD_HELP}
      />
      <Submit pending={pending}>Save Password</Submit>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  return (
    <form action={action} style={formStyle}>
      <Messages state={state} />
      <Field
        label="Current Password"
        name="current"
        type="password"
        autoComplete="current-password"
        required
      />
      <Field
        label="New Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        helper={PASSWORD_HELP}
      />
      <Submit pending={pending}>Save Password</Submit>
    </form>
  );
}

export function DevSignInForm({ next }: { next: string | null }) {
  const [state, action, pending] = useActionState(devSignInAction, null);
  return (
    <form action={action} style={formStyle}>
      <Messages state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        label="Dev Email"
        name="email"
        type="email"
        required
        defaultValue={state?.values?.email}
        helper="Development only: signs in with just an email."
      />
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          color: "rgba(255,255,255,0.6)",
          fontSize: "13px",
          cursor: "pointer",
        }}
      >
        <input type="checkbox" name="admin" style={{ accentColor: "#22d3ee" }} />
        Sign in as an admin
      </label>
      <Submit pending={pending} secondary>
        Sign In (Dev)
      </Submit>
    </form>
  );
}

/** The confirm-your-email strip shown to signed-in users whose email isn't confirmed. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<FormState>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div
      role="status"
      style={{
        background: "rgba(251,191,36,0.12)",
        borderBottom: "1px solid rgba(251,191,36,0.3)",
        color: "#fde68a",
        padding: "10px 1rem",
        fontSize: "13px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        flexWrap: "wrap",
        textAlign: "center",
      }}
    >
      <span>
        Confirm your email: we sent a link to <strong style={{ color: "white" }}>{email}</strong>.
        {state?.message && <> {state.message}</>}
        {state?.error && <> {state.error}</>}
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setState(await resendVerificationAction()))}
        style={{
          background: "rgba(251,191,36,0.15)",
          border: "1px solid rgba(251,191,36,0.4)",
          borderRadius: 999,
          padding: "5px 14px",
          color: "#fbbf24",
          fontWeight: 700,
          fontSize: "12px",
          cursor: pending ? "not-allowed" : "pointer",
          opacity: pending ? 0.6 : 1,
        }}
      >
        Resend
      </button>
    </div>
  );
}
