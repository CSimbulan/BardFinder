/* eslint-disable react/no-unescaped-entities -- prose carried over from the old app as it was */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/client/components/PageHeader";
import { contactEmail } from "@/server/env";

// Carried over from the old app's PrivacyPolicy page.

export const metadata: Metadata = { title: "Privacy Policy · BardFinder" };

const LAST_UPDATED = "December 11, 2026";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <div style={{ marginBottom: 28 }}>
    <h2
      style={{
        fontFamily: "'Space Mono', monospace",
        fontWeight: 800,
        color: "#241c2b",
        fontSize: "1rem",
        margin: "0 0 10px",
        borderLeft: "3px solid #b9a6e3",
        paddingLeft: 12,
      }}
    >
      {title}
    </h2>
    <div style={{ color: "#241c2b", fontSize: "13px", lineHeight: 1.8 }}>{children}</div>
  </div>
);

const P = ({ children }: { children: ReactNode }) => (
  <p style={{ margin: "0 0 10px" }}>{children}</p>
);
const Li = ({ children }: { children: ReactNode }) => (
  <li style={{ marginBottom: 6 }}>{children}</li>
);

export default function PrivacyPolicyPage() {
  const contact = contactEmail();
  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      <PageHeader title="Privacy Policy" />

      <div style={{ padding: "1.5rem 1rem" }}>
        <div
          style={{
            background: "rgba(185,166,227,0.06)",
            border: "2px solid #241c2b",
            borderRadius: "1.25rem",
            padding: "16px",
            marginBottom: 24,
          }}
        >
          <p style={{ color: "#5a4a94", fontWeight: 700, fontSize: "13px", margin: "0 0 4px" }}>
            BardFinder
          </p>
          <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
            Last updated: {LAST_UPDATED} · Compliant with PIPEDA (Canada's federal privacy law)
          </p>
        </div>

        <Section title="1. Who We Are">
          <P>
            BardFinder is based in Toronto, Ontario, Canada. We are committed to protecting your
            privacy and handling your personal information responsibly under Canada's Personal
            Information Protection and Electronic Documents Act (PIPEDA).
          </P>
        </Section>

        <Section title="2. Information We Collect">
          <P>
            <strong style={{ color: "#241c2b" }}>Information you provide:</strong>
          </P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>Display name (chosen by you — not your real name)</Li>
            <Li>Email address (used to sign in and for account emails only)</Li>
            <Li>Password (stored only in a scrambled, one-way form that no one can read back)</Li>
            <Li>Character customization preferences</Li>
            <Li>Music genre preferences</Li>
            <Li>Venue and event submissions</Li>
            <Li>Community tips and content you post</Li>
          </ul>
          <P>
            <strong style={{ color: "#241c2b" }}>Information collected automatically:</strong>
          </P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>
              Location data (only when you use the map or check in — not tracked in background)
            </Li>
            <Li>Check-in history (which venues you visited and when)</Li>
            <Li>App usage data (which features you use)</Li>
            <Li>Device type and operating system</Li>
          </ul>
        </Section>

        <Section title="3. How We Use Your Information">
          <P>We use your information to:</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>Provide and improve the BardFinder service</Li>
            <Li>Show your character and check-in history</Li>
            <Li>
              Show friends you've connected with your character, level, trophies and the shows
              you're going to (never your check-ins, and your location only if you turn on Share My
              Location)
            </Li>
            <Li>
              Show the artist profile you choose to make (artist name, genre, bio, music links and
              the lineups you&apos;re on) to everyone, without your player name
            </Li>
            <Li>Send notifications you've opted into</Li>
            <Li>Provide venue owners with anonymized check-in analytics</Li>
            <Li>Prevent fraud and abuse on the platform</Li>
          </ul>
          <P>We do not sell your personal information to third parties. Ever.</P>
        </Section>

        <Section title="4. What We Never Share">
          <P>
            Your email address is never displayed to other users, venue owners, or any third party.
            Other BardFinder users only ever see your chosen display name.
          </P>
          <P>
            Check-ins never store your GPS coordinates: we only record which venue and show you
            checked into.
          </P>
          <P>
            Your location is private by default: other players and your friends can&apos;t see it.
            If you turn on Share My Location in Settings (it&apos;s off until you do), you choose
            how long (15, 30 or 60 minutes) and who sees you: all your friends, or only the friends
            you pick. Nobody else ever sees your shared location, BardFinder&apos;s admins included.
            Sharing turns itself off when the time is up, and turning it off (or the timer running
            out) deletes your shared location. A shared location older than 30 minutes is never
            shown.
          </P>
          <P>
            The other time your location is shown is a busker pin you choose to drop. It appears on
            the map where you placed it, without your name (a busker&apos;s pin shows the stage name
            they typed), until it expires after at most four hours. Pins are deleted 30 days after
            they expire.
          </P>
          <P>
            We never sell, rent, or trade your personal information to advertisers or data brokers.
          </P>
        </Section>

        <Section title="5. Venue Analytics">
          <P>
            Venue owners who subscribe to BardFinder's Venue Pro tier receive anonymized analytics
            about check-ins at their venue. This includes aggregate data such as total check-ins,
            peak times, and general neighbourhood data. Individual user identities are never
            revealed to venue owners.
          </P>
        </Section>

        <Section title="6. Location Data">
          <P>
            BardFinder only accesses your location when you actively use the map, check in at a
            venue or drop a busker pin. We do not track your location in the background. While Share
            My Location is on, the open map sends your position about once a minute; with it off,
            your position never leaves your device except for a check-in (checked against the venue,
            then discarded) or a busker pin you drop.
          </P>
          <P>
            You can revoke location permissions at any time through your device settings. Some
            features (map, GPS check-in) will not work without location access.
          </P>
        </Section>

        <Section title="7. Data Storage">
          <P>
            Your data is stored in a PostgreSQL database hosted by Neon, and the App runs on Vercel.
            Account emails (confirming your address and resetting your password) are sent through
            Brevo. Each of these providers protects data with encryption and access controls.
          </P>
          <P>
            We retain your data for as long as your account is active. If you delete your account,
            it disappears from BardFinder straight away: you&apos;re signed out and other players
            can no longer see you. We keep a copy for 30 days in case you change your mind (email us
            within that time and we can restore it), then your personal data is deleted for good.
          </P>
        </Section>

        <Section title="8. Your Rights Under PIPEDA">
          <P>As a Canadian user you have the right to:</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>Access the personal information we hold about you</Li>
            <Li>Request correction of inaccurate information</Li>
            <Li>Request deletion of your account and associated data</Li>
            <Li>Withdraw consent for data collection (by deleting your account)</Li>
            <Li>File a complaint with the Office of the Privacy Commissioner of Canada</Li>
          </ul>
          <P>
            To exercise any of these rights contact us at{" "}
            <a href={`mailto:${contact}`} style={{ color: "#2f6584" }}>
              {contact}
            </a>
            .
          </P>
        </Section>

        <Section title="9. Children's Privacy">
          <P>
            BardFinder is not intended for users under 13 years of age. We do not knowingly collect
            personal information from children under 13. If we become aware that a child under 13
            has provided us with personal information we will delete it immediately.
          </P>
        </Section>

        <Section title="10. Changes to This Policy">
          <P>
            We may update this Privacy Policy from time to time. We will notify you of significant
            changes through the App. Continued use of BardFinder after changes constitutes
            acceptance of the updated policy.
          </P>
        </Section>

        <Section title="11. Contact Us">
          <P>Privacy questions or requests:</P>
          <P>
            <strong style={{ color: "#241c2b" }}>BardFinder — Privacy</strong>
            <br />
            Toronto, Ontario, Canada
            <br />
            <a href={`mailto:${contact}`} style={{ color: "#2f6584" }}>
              {contact}
            </a>
          </P>
        </Section>
      </div>
    </div>
  );
}
