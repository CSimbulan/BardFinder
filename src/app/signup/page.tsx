import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/client/components/auth-forms";
import { AuthLink, AuthShell } from "@/client/components/auth-ui";
import { auth } from "@/server/auth/config";

export const metadata: Metadata = { title: "Create Account · BardFinder" };

export default async function SignUpPage() {
  if ((await auth())?.user?.id) redirect("/");
  return (
    <AuthShell
      title="Create Account"
      subtitle="The basics are free for everyone. We'll email you a link to confirm your address."
    >
      <SignUpForm />
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "12px", margin: 0, lineHeight: 1.6 }}>
        By creating an account you agree to the <AuthLink href="/terms">Terms of Service</AuthLink>{" "}
        and <AuthLink href="/privacy">Privacy Policy</AuthLink>.
      </p>
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "13px", margin: 0 }}>
        Have an account? <AuthLink href="/signin">Sign In</AuthLink>
      </p>
    </AuthShell>
  );
}
