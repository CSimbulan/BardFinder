import type { Metadata } from "next";
import { ResetPasswordForm } from "@/client/components/auth-forms";
import { AuthLink, AuthShell, Notice } from "@/client/components/auth-ui";

export const metadata: Metadata = { title: "New Password · BardFinder" };

/** Opened from the reset email. */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <AuthShell title="Link Expired">
        <Notice tone="error">This link is incomplete. Ask for a new one.</Notice>
        <AuthLink href="/forgot-password">Send Reset Link</AuthLink>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="New Password"
      subtitle="Choose a new password. You'll be signed in, and signed out everywhere else."
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
