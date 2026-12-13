"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import type { VenueChoice } from "@/server/venues/removal";
import {
  AccountError,
  TooManySignInAttempts,
  changePassword,
  requestPasswordEmail,
  resendVerification,
  resetPassword,
  scheduleAccountDeletion,
  signUp,
  suspensionFor,
} from "@/server/auth/accounts";
import { auth, signIn, signOut, SUSPENDED, TOO_MANY_ATTEMPTS } from "@/server/auth/config";
import { safeReturnPath } from "@/lib/return-path";
import { configuredSiteUrl } from "@/server/env";
import { clientIp, FORM_LIMITS, hitLimit, TOO_MANY_FROM_NETWORK } from "@/server/rate-limit";

// Server actions for the sign-in, sign-up and password forms. Each returns a FormState for
// useActionState; success usually ends in a redirect (thrown by signIn) instead.

export type FormState = {
  error?: string;
  message?: string;
  /**
   * What was typed in the form's text fields (never passwords). React clears a form after its
   * action runs, so the fields refill from these after an error.
   */
  values?: Record<string, string>;
} | null;

/**
 * The site's address for emailed links: AUTH_URL or the Vercel deployment's own address (see
 * configuredSiteUrl), else, locally, this request's origin.
 */
async function baseUrl(): Promise<string> {
  const configured = configuredSiteUrl();
  if (configured) return configured;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Whether this visitor has used a form that creates accounts or sends email too often lately
 * (see FORM_LIMITS). Only applies where the host says who the visitor is.
 */
async function overFormLimit(form: keyof typeof FORM_LIMITS): Promise<boolean> {
  const ip = clientIp(await headers());
  if (!ip) return false;
  const { max, windowMs } = FORM_LIMITS[form];
  return hitLimit(`${form}:${ip}`, max, windowMs);
}

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

const EMAIL_FAILED = "We couldn't send the email just now. Try again in a few minutes.";

/**
 * Sign in with an email or username (`login`) and password; on success this redirects (signIn
 * throws the redirect).
 */
async function passwordSignIn(login: string, password: string, redirectTo = "/") {
  await signIn("password", { login, password, redirectTo });
}

/** The form's non-password text fields, to refill it after an error. */
const kept = (formData: FormData, names: string[]) =>
  Object.fromEntries(names.map((name) => [name, field(formData, name)]));

/**
 * Turn an AccountError into a message for the form, keeping what was typed in `values`;
 * anything else is a real failure.
 */
function failure(err: unknown, values?: Record<string, string>): FormState {
  if (err instanceof AccountError) return { error: err.message, values };
  if (err instanceof AuthError && (err as { code?: string }).code === TOO_MANY_ATTEMPTS) {
    return { error: new TooManySignInAttempts().message, values };
  }
  if (err instanceof AuthError) return { error: "Wrong email, username or password.", values };
  throw err;
}

/** Like failure, but a suspended or deleted account (right password) is told why. */
async function signInFailure(err: unknown, login: string, values?: Record<string, string>) {
  if (err instanceof AuthError && (err as { code?: string }).code === SUSPENDED) {
    return { error: (await suspensionFor(login)) ?? "This account is suspended.", values };
  }
  return failure(err, values);
}

export async function signInWithPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    await passwordSignIn(
      field(formData, "login"),
      field(formData, "password"),
      safeReturnPath(field(formData, "next")) ?? "/",
    );
  } catch (err) {
    return signInFailure(err, field(formData, "login"), kept(formData, ["login"]));
  }
  return null;
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, "email");
  const password = field(formData, "password");
  const typed = kept(formData, ["email", "username"]);
  if (await overFormLimit("signUp")) return { error: TOO_MANY_FROM_NETWORK, values: typed };
  try {
    await signUp({ email, username: field(formData, "username"), password }, await baseUrl());
  } catch (err) {
    return failure(err, typed);
  }
  // Signed in straight away; a banner asks them to confirm their email.
  try {
    await passwordSignIn(email, password, "/");
  } catch (err) {
    return failure(err);
  }
  return null;
}

/** Development only: sign in with just an email (creates the account the first time). */
export async function devSignInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    await signIn("dev", {
      email: field(formData, "email"),
      admin: formData.get("admin") === "on" ? "true" : "false",
      redirectTo: safeReturnPath(field(formData, "next")) ?? "/",
    });
  } catch (err) {
    if (err instanceof AuthError)
      return { error: "Enter a valid email address.", values: kept(formData, ["email"]) };
    throw err;
  }
  return null;
}

export async function forgotPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (await overFormLimit("passwordEmail")) {
    return { error: TOO_MANY_FROM_NETWORK, values: kept(formData, ["email"]) };
  }
  try {
    await requestPasswordEmail(field(formData, "email"), await baseUrl());
  } catch (err) {
    return failure(err, kept(formData, ["email"]));
  }
  return {
    message: "If an account uses that email, we sent it a link to reset the password.",
  };
}

export async function resetPasswordAction(
  token: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = field(formData, "password");
  let email: string | null;
  try {
    email = await resetPassword(token, password);
  } catch (err) {
    return failure(err);
  }
  if (!email) return { error: "This link has expired or was already used. Ask for a new one." };
  try {
    await passwordSignIn(email, password, "/");
  } catch (err) {
    return failure(err);
  }
  return null;
}

export async function resendVerificationAction(): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in first." };
  const outcome = await resendVerification(session.user.id, await baseUrl());
  if (outcome === "sent") return { message: "Sent. Check your inbox." };
  if (outcome === "throttled") return { error: "We just sent one. Wait a minute, then try again." };
  if (outcome === "failed") return { error: EMAIL_FAILED };
  return { message: "Your email is already confirmed." };
}

/**
 * Change the password. Other sessions are signed out; this one signs in again with the new
 * password so it carries on.
 */
export async function changePasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return { error: "Sign in first." };
  const next = field(formData, "password");
  try {
    await changePassword(session.user.id, field(formData, "current"), next);
  } catch (err) {
    return failure(err);
  }
  try {
    await passwordSignIn(session.user.email, next, "/settings?saved=password");
  } catch (err) {
    return failure(err);
  }
  return null;
}

/**
 * Delete the account in 30 days (after checking the password; signing in cancels it), then sign
 * out to the start screen. Fields
 * named venue:<id> say what happens to each venue they ran (deleteAccount checks the values).
 */
export async function deleteAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in first." };
  const choices: Record<string, VenueChoice> = {};
  for (const [name, value] of formData.entries()) {
    if (name.startsWith("venue:") && typeof value === "string") {
      choices[name.slice("venue:".length)] = value as VenueChoice;
    }
  }
  try {
    await scheduleAccountDeletion(session.user.id, field(formData, "password"), choices);
  } catch (err) {
    return failure(err);
  }
  await signOut({ redirectTo: "/?deleted=1" });
  return null;
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
