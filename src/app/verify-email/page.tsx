import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, Notice, primaryButtonStyle } from "@/client/components/auth-ui";
import { verifyEmail } from "@/server/auth/accounts";

export const metadata: Metadata = { title: "Confirm Email · BardFinder" };

/**
 * Opened from the confirmation email. Works signed in or out: a signed-in session picks up the
 * confirmation on its next request (unconfirmed sessions re-check every time).
 */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const userId = token ? await verifyEmail(token) : null;
  return (
    <AuthShell title={userId ? "Email Confirmed" : "Link Expired"}>
      {userId ? (
        <Notice tone="success">Thanks, your email is confirmed.</Notice>
      ) : (
        <Notice tone="error">
          This link has expired or was already used. Sign in and use Resend in the banner to get a
          new one.
        </Notice>
      )}
      <Link href="/" style={primaryButtonStyle}>
        Open BardFinder
      </Link>
    </AuthShell>
  );
}
