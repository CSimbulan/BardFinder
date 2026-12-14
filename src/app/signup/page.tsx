import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/client/components/auth-forms";
import { AuthLink, AuthShell } from "@/client/components/auth-ui";
import { auth } from "@/server/auth/config";
import { isStaging, STAGING_SIGN_UP_MESSAGE } from "@/server/env";

export const metadata: Metadata = { title: "Create Account · BardFinder" };

export default async function SignUpPage() {
  if ((await auth())?.user?.id) redirect("/");
  // The test site takes no sign-ups (the server refuses them too).
  if (isStaging()) {
    return (
      <AuthShell title="Sign-Ups Closed" subtitle={STAGING_SIGN_UP_MESSAGE}>
        <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
          Have a test account? <AuthLink href="/signin">Sign In</AuthLink>
        </p>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="Create Account"
      subtitle="The basics are free for everyone. We'll email you a link to confirm your address."
    >
      <SignUpForm />
      <p style={{ color: "#5d5163", fontSize: "12px", margin: 0, lineHeight: 1.6 }}>
        By creating an account you agree to the <AuthLink href="/terms">Terms of Service</AuthLink>{" "}
        and <AuthLink href="/privacy">Privacy Policy</AuthLink>.
      </p>
      <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
        Have an account? <AuthLink href="/signin">Sign In</AuthLink>
      </p>
    </AuthShell>
  );
}
