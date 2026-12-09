import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/client/components/auth-forms";
import { AuthLink, AuthShell } from "@/client/components/auth-ui";

export const metadata: Metadata = { title: "Reset Password · BardFinder" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset Password"
      subtitle="Enter your email and we'll send you a link to choose a new password."
    >
      <ForgotPasswordForm />
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "13px", margin: 0 }}>
        Remembered it? <AuthLink href="/signin">Sign In</AuthLink>
      </p>
    </AuthShell>
  );
}
