/* eslint-disable react/no-unescaped-entities -- prose carried over from the old app as it was */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/client/components/PageHeader";
import { contactEmail } from "@/server/env";

// Carried over from the old app's TermsOfService page.

export const metadata: Metadata = { title: "Terms of Service · BardFinder" };

const LAST_UPDATED = "December 9, 2026";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <div style={{ marginBottom: 28 }}>
    <h2
      style={{
        fontFamily: "'Space Mono', monospace",
        fontWeight: 800,
        color: "#241c2b",
        fontSize: "1rem",
        margin: "0 0 10px",
        borderLeft: "3px solid #9cc6e6",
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

export default function TermsOfServicePage() {
  const contact = contactEmail();
  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      <PageHeader title="Terms of Service" />

      <div style={{ padding: "1.5rem 1rem" }}>
        {/* Header card */}
        <div
          style={{
            background: "rgba(156,198,230,0.06)",
            border: "2px solid #241c2b",
            borderRadius: "1.25rem",
            padding: "16px",
            marginBottom: 24,
          }}
        >
          <p style={{ color: "#2f6584", fontWeight: 700, fontSize: "13px", margin: "0 0 4px" }}>
            BardFinder
          </p>
          <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
            Last updated: {LAST_UPDATED} · Governed by the laws of Ontario, Canada
          </p>
        </div>

        <Section title="1. Acceptance of Terms">
          <P>
            By downloading, accessing, or using BardFinder ("the App"), you agree to be bound by
            these Terms of Service ("Terms"). If you do not agree to these Terms, do not use the
            App.
          </P>
          <P>
            These Terms constitute a legally binding agreement between you and BardFinder ("we,"
            "us," or "our"), based in Toronto, Ontario, Canada.
          </P>
        </Section>

        <Section title="2. What BardFinder Is">
          <P>
            BardFinder is a discovery platform that connects music fans with live music events,
            venues, and performers in Toronto. We are a platform — not an event organizer, venue
            operator, or talent agency.
          </P>
          <P>
            We do not organize, host, run, or manage any of the events, performances, or venues
            listed on the App. All event and venue information is submitted by third parties or
            sourced from public data.
          </P>
        </Section>

        <Section title="3. Platform Liability Disclaimer">
          <P>
            <strong style={{ color: "#241c2b" }}>BardFinder is not responsible for:</strong>
          </P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>
              Any events, shows, or performances listed on the App, including cancellations,
              changes, or no-shows
            </Li>
            <Li>The accuracy of venue or event information submitted by third parties</Li>
            <Li>
              Any injury, loss, damage, or harm that occurs at or in connection with any venue or
              event listed on the App
            </Li>
            <Li>The conduct of any venue, band, busker, promoter, or other user on the platform</Li>
            <Li>Any financial transactions between users and third-party venues or performers</Li>
            <Li>Any content submitted by users including reviews, tips, or event listings</Li>
          </ul>
          <P>
            By attending any event or visiting any venue discovered through BardFinder, you do so
            entirely at your own risk.
          </P>
        </Section>

        <Section title="4. User Accounts">
          <P>
            You must be at least 13 years old to use BardFinder. By creating an account you confirm
            you meet this requirement.
          </P>
          <P>
            You are responsible for maintaining the security of your account and for all activity
            that occurs under your account. You agree to notify us immediately of any unauthorized
            use of your account.
          </P>
          <P>
            We reserve the right to suspend or terminate any account at any time for any reason
            including violation of these Terms.
          </P>
        </Section>

        <Section title="5. Venue and Event Submissions">
          <P>
            Anyone may submit a venue or event for review. All submissions are reviewed by
            BardFinder before appearing publicly on the App. Approval is granted at our sole
            discretion.
          </P>
          <P>By submitting a venue or event you confirm that:</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>The information is accurate and up to date</Li>
            <Li>You have the right to list the venue or event</Li>
            <Li>The event is legal and complies with all applicable laws</Li>
            <Li>The event does not promote hate, violence, discrimination, or illegal activity</Li>
          </ul>
          <P>
            We reserve the right to remove any listing at any time without notice or explanation.
          </P>
        </Section>

        <Section title="6. User Conduct">
          <P>You agree not to use BardFinder to:</P>
          <ul style={{ paddingLeft: 20 }}>
            <Li>Post false, misleading, or fraudulent information</Li>
            <Li>Harass, threaten, or harm other users</Li>
            <Li>Submit listings for illegal events or activities</Li>
            <Li>Spam, scrape, or abuse the platform in any way</Li>
            <Li>Impersonate any person or organization</Li>
            <Li>Violate any applicable local, provincial, or federal laws</Li>
          </ul>
        </Section>

        <Section title="7. Points, Coins, and Virtual Currency">
          <P>
            BardFinder's points and coins are virtual currency with no real-world monetary value.
            They cannot be transferred, sold, or exchanged for cash. They may be modified, reduced,
            or removed at any time at our discretion.
          </P>
          <P>
            Any paid subscriptions or purchases made through the App are governed by our refund
            policy. Digital subscriptions are generally non-refundable once activated.
          </P>
        </Section>

        <Section title="8. Intellectual Property">
          <P>
            All content created by BardFinder including the BardFinder name, logo, design, and code
            is our exclusive property. You may not copy, reproduce, or distribute any part of the
            App without written permission.
          </P>
          <P>
            By submitting content to BardFinder (tips, photos, event info) you grant us a
            non-exclusive licence to display that content on the platform.
          </P>
        </Section>

        <Section title="9. Privacy">
          <P>
            Your use of the App is also governed by our Privacy Policy, which is incorporated into
            these Terms by reference. Please review our Privacy Policy to understand our practices.
          </P>
        </Section>

        <Section title="10. Limitation of Liability">
          <P>
            To the maximum extent permitted by applicable law, BardFinder shall not be liable for
            any indirect, incidental, special, consequential, or punitive damages arising from your
            use of the App or attendance at any event discovered through the App.
          </P>
          <P>
            Our total liability to you for any claims arising from these Terms shall not exceed the
            amount you paid to us in the 12 months preceding the claim, or $100 CAD, whichever is
            less.
          </P>
        </Section>

        <Section title="11. Changes to Terms">
          <P>
            We may update these Terms at any time. Continued use of the App after changes
            constitutes acceptance of the new Terms. We will notify users of significant changes
            through the App.
          </P>
        </Section>

        <Section title="12. Contact">
          <P>Questions about these Terms? Contact us at:</P>
          <P>
            <strong style={{ color: "#241c2b" }}>BardFinder</strong>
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
