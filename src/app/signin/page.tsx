import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DevSignInForm, SignInForm } from "@/client/components/auth-forms";
import { AuthLink, AuthLinks, AuthShell, Notice } from "@/client/components/auth-ui";
import { safeReturnPath } from "@/lib/return-path";
import { auth, devLoginEnabled } from "@/server/auth/config";
import { isStaging } from "@/server/env";

export const metadata: Metadata = { title: "Sign In · BardFinder" };

const ERRORS: Record<string, string> = {
  CredentialsSignin: "Wrong email or password.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next: nextParam } = await searchParams;
  // The page they opened while signed out, to go back to afterwards.
  const next = safeReturnPath(nextParam);
  if ((await auth())?.user?.id) redirect(next ?? "/");

  return (
    <AuthShell title="Sign In" subtitle="Welcome back. Find tonight's shows.">
      {error && <Notice tone="error">{ERRORS[error] ?? "Sign-in failed. Try again."}</Notice>}
      <SignInForm next={next} />
      <AuthLinks>
        <AuthLink href="/forgot-password">Forgot Password?</AuthLink>
        {!isStaging() && <AuthLink href="/signup">Create Account</AuthLink>}
      </AuthLinks>
      {devLoginEnabled && (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#5d5163",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.1em",
            }}
          >
            <div style={{ flex: 1, height: 1, background: "rgba(36,28,43,0.1)" }} />
            DEVELOPMENT
            <div style={{ flex: 1, height: 1, background: "rgba(36,28,43,0.1)" }} />
          </div>
          <DevSignInForm next={next} />
        </>
      )}
    </AuthShell>
  );
}
