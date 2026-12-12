// Sends email through Brevo's transactional API (https://developers.brevo.com). With no
// BREVO_API_KEY (local development, dev:local, tests), emails aren't sent: they're printed to
// the server log and kept in memory, where tests and the dev-only /api/dev/last-email read them.
// In production a missing key is an error instead (see missingProductionEnv).
// Framework-free, like the GraphQL layer.

import { BRAND, BRAND_GRADIENT } from "../lib/brand";

export type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Where replies go, if not the sender: e.g. the player who wrote to support. */
  replyTo?: string;
};

/**
 * Emails "sent" without an API key, newest last (at most 20). Kept on globalThis: page code and
 * API routes each load their own copy of this module, and both need the same outbox.
 */
export const outbox: Email[] = ((globalThis as { __bfOutbox?: Email[] }).__bfOutbox ??= []);

/** "BardFinder <hello@example.com>" or a bare address → Brevo's sender object. */
function parseSender(from: string): { name?: string; email: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return match ? { name: match[1] || undefined, email: match[2] } : { email: from.trim() };
}

export async function sendEmail(email: Email): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "production") {
    // Never print the message in production: its links reset passwords.
    throw new Error("BREVO_API_KEY isn't set, so email can't be sent");
  }
  if (!apiKey) {
    outbox.push(email);
    if (outbox.length > 20) outbox.shift();
    if (process.env.NODE_ENV !== "test") {
      console.info(`\n[email] To: ${email.to}\n[email] ${email.subject}\n${email.text}\n`);
    }
    return;
  }
  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error("EMAIL_FROM must be set to send email");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: parseSender(from),
      to: [{ email: email.to }],
      ...(email.replyTo ? { replyTo: { email: email.replyTo } } : {}),
      subject: email.subject,
      textContent: email.text,
      htmlContent: email.html,
    }),
  });
  if (!res.ok) {
    throw new Error(`Brevo couldn't send the email (${res.status}): ${await res.text()}`);
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * A short email with one button-style link: a white card with BardFinder's colour strip and
 * name on top. Tables and inline styles, as email clients expect.
 */
function linkEmail(
  to: string,
  subject: string,
  intro: string,
  action: string,
  url: string,
  outro: string,
): Email {
  const muted = "font-size:13px;line-height:1.5;color:#666";
  return {
    to,
    subject,
    text: `BardFinder\n\n${intro}\n\n${action}: ${url}\n\n${outro}`,
    html: `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f5f5f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:8px;overflow:hidden;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#222">
<tr><td style="height:6px;line-height:6px;font-size:0;background-color:${BRAND.blue};background-image:${BRAND_GRADIENT}">&nbsp;</td></tr>
<tr><td align="center" style="padding:28px 32px 8px">
<div style="font-size:40px;line-height:1">🎵</div>
<div style="margin-top:10px;font-size:24px;font-weight:800;color:${BRAND.cyanDark}">BardFinder</div>
</td></tr>
<tr><td style="padding:16px 32px 28px;font-size:15px;line-height:1.5">
<p style="margin:0 0 20px">${escapeHtml(intro).replace(/\n/g, "<br>")}</p>
<p style="margin:0 0 20px;text-align:center"><a href="${escapeHtml(url)}" style="display:inline-block;padding:11px 22px;background:${BRAND.cyanDark};color:#ffffff;border-radius:6px;text-decoration:none;font-weight:600">${escapeHtml(action)}</a></p>
<p style="margin:0 0 12px;${muted}">Or paste this link into your browser:<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>
<p style="margin:0;${muted}">${escapeHtml(outro)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body></html>`,
  };
}

export const verifyEmailMessage = (to: string, url: string) =>
  linkEmail(
    to,
    "Confirm your email for BardFinder",
    "Thanks for joining BardFinder. Confirm this is your email address:",
    "Confirm Email",
    url,
    "The link works for 24 hours. If you didn't sign up, you can ignore this email.",
  );

export const passwordEmailMessage = (to: string, url: string) =>
  linkEmail(
    to,
    "Reset your BardFinder password",
    "Someone asked to reset the password for the BardFinder account that uses this email. Choose a new password here:",
    "Reset Password",
    url,
    "The link works for 1 hour. If you didn't ask for this, you can ignore this email; your account hasn't changed.",
  );

/** A BardFinder notice, e.g. a show's new time, with a button to open it in the app. */
export const noticeEmailMessage = (to: string, title: string, body: string, url: string) =>
  linkEmail(
    to,
    title,
    body,
    "Open BardFinder",
    url,
    "You're getting this because of a show or request on your BardFinder account.",
  );

/**
 * To someone who just deleted their account and left venues they ran to the admins: they're off
 * the map and go within a week unless the person replies. Replies go to support when set.
 */
export const venuesLeftEmailMessage = (
  to: string,
  venueNames: string[],
  url: string,
  replyTo?: string,
): Email => {
  const list = venueNames.join(", ");
  const one = venueNames.length === 1;
  return {
    ...linkEmail(
      to,
      `What happens to ${one ? venueNames[0] : "your venues"} on BardFinder`,
      `You deleted your BardFinder account. You ran ${list}. ${one ? "It's" : "They're"} off the ` +
        `map now, and BardFinder will remove ${one ? "it" : "them"} within a week.\n\n` +
        `Want to keep running ${one ? "it" : "them"}? Reply to this email, or sign up again and ` +
        `tell us your new username, and we'll give ${one ? "it" : "them"} back.`,
      "Open BardFinder",
      url,
      "You're getting this because you deleted a BardFinder account that ran venues.",
    ),
    ...(replyTo ? { replyTo } : {}),
  };
};

/**
 * A support request, to BardFinder's own support addresses. Replies go to the player when
 * their address is confirmed.
 */
export const supportEmailMessage = (
  to: string,
  request: { subject: string; lines: string[]; url: string; replyTo: string | null },
): Email => ({
  ...linkEmail(
    to,
    request.subject,
    request.lines.join("\n"),
    "Open in BardFinder",
    request.url,
    request.replyTo
      ? "Reply to this email to write to the player."
      : "The player hasn't confirmed their email, so answer in BardFinder.",
  ),
  ...(request.replyTo ? { replyTo: request.replyTo } : {}),
});
