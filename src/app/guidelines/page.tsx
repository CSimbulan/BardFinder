/* eslint-disable react/no-unescaped-entities -- prose carried over from the old app as it was */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/client/components/PageHeader";
import { contactEmail } from "@/server/env";

// Carried over from the old app's CommunityGuidelines page.

export const metadata: Metadata = { title: "Community Guidelines · BardFinder" };

const Rule = ({
  emoji,
  title,
  children,
  color = "#22d3ee",
}: {
  emoji: string;
  title: string;
  children: ReactNode;
  color?: string;
}) => (
  <div
    style={{
      background: `${color}08`,
      border: `1px solid ${color}20`,
      borderRadius: "1.25rem",
      padding: "16px",
      marginBottom: 12,
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
      <span style={{ fontSize: "1.5rem" }}>{emoji}</span>
      <h3
        style={{
          fontFamily: "Poppins,sans-serif",
          fontWeight: 800,
          color: "white",
          fontSize: "14px",
          margin: 0,
        }}
      >
        {title}
      </h3>
    </div>
    <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "13px", margin: 0, lineHeight: 1.7 }}>
      {children}
    </p>
  </div>
);

export default function CommunityGuidelinesPage() {
  const contact = contactEmail();
  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      <PageHeader title="Community Guidelines" />

      <div style={{ padding: "1.5rem 1rem" }}>
        {/* Intro */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: "3rem", marginBottom: 12 }}>🎵</div>
          <h1
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "1.4rem",
              margin: "0 0 10px",
            }}
          >
            BardFinder is for everyone
          </h1>
          <p
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: "13px",
              lineHeight: 1.7,
              maxWidth: 400,
              margin: "0 auto",
            }}
          >
            We're building a platform that celebrates Toronto's entire music community — from
            sold-out venues to buskers on the corner. These guidelines keep it safe and welcoming
            for all.
          </p>
        </div>

        {/* The good stuff */}
        <p
          style={{
            color: "rgba(255,255,255,0.35)",
            fontSize: "10px",
            fontWeight: 700,
            letterSpacing: "0.15em",
            margin: "0 0 12px",
          }}
        >
          BE THIS
        </p>

        <Rule emoji="🤝" title="Respectful to everyone" color="#22d3ee">
          Every musician, venue, and fan on BardFinder deserves respect regardless of their genre,
          experience level, background, or income. The busker playing for tips has the same place in
          this community as the headliner.
        </Rule>

        <Rule emoji="✅" title="Honest and accurate" color="#22c55e">
          Only submit venues and events that are real. Make sure information like dates, times,
          cover charges, and locations is accurate. People are making plans based on what you post.
        </Rule>

        <Rule emoji="💬" title="Constructive with your tips" color="#fbbf24">
          Venue tips and community content should be genuinely helpful — parking info, sound quality
          notes, door times. Keep it useful for fellow music fans.
        </Rule>

        <Rule emoji="❤️" title="Supportive of local music" color="#ec4899">
          Share shows. Follow artists. Show up. Drop a tip for a busker. The whole point of
          BardFinder is to get more people out supporting live music. Be that person.
        </Rule>

        {/* The bad stuff */}
        <p
          style={{
            color: "rgba(255,255,255,0.35)",
            fontSize: "10px",
            fontWeight: 700,
            letterSpacing: "0.15em",
            margin: "24px 0 12px",
          }}
        >
          DON'T DO THIS
        </p>

        <Rule emoji="🚫" title="No hate or discrimination" color="#ef4444">
          Content that discriminates against or demeans anyone based on race, ethnicity, gender,
          sexuality, religion, disability, or any other characteristic has no place here. This will
          result in immediate removal.
        </Rule>

        <Rule emoji="⚠️" title="No fake or misleading listings" color="#f59e0b">
          Don't submit fake venues, cancelled events presented as active, or events you don't have
          the right to list. Don't impersonate artists, venues, or other users.
        </Rule>

        <Rule emoji="🔞" title="No illegal or harmful content" color="#ef4444">
          Don't list events that promote illegal activity. Don't use the platform to harass,
          threaten, or harm other users. Don't share personal information about others without their
          consent.
        </Rule>

        <Rule emoji="📵" title="No spam" color="#6b7280">
          Don't flood the platform with duplicate listings, irrelevant content, or promotional
          material that doesn't belong. One listing per event, kept accurate and up to date.
        </Rule>

        {/* Enforcement */}
        <div
          style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "1.25rem",
            padding: "16px",
            marginTop: 24,
          }}
        >
          <h3
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 800,
              color: "white",
              fontSize: "14px",
              margin: "0 0 10px",
            }}
          >
            How we enforce these guidelines
          </h3>
          <p
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: "13px",
              lineHeight: 1.7,
              margin: "0 0 10px",
            }}
          >
            All venue and event submissions are reviewed before going live. Community content like
            tips can be reported by any user. Violations may result in content removal, account
            suspension, or permanent ban depending on severity.
          </p>
          <p
            style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", lineHeight: 1.7, margin: 0 }}
          >
            We're a small team and we genuinely care about this community. If you see something
            wrong, report it — we'll handle it personally.
          </p>
        </div>

        {/* Report */}
        <div
          style={{
            background: "linear-gradient(135deg,rgba(34,211,238,0.08),rgba(59,130,246,0.08))",
            border: "1px solid rgba(34,211,238,0.2)",
            borderRadius: "1.25rem",
            padding: "16px",
            marginTop: 12,
            textAlign: "center",
          }}
        >
          <p style={{ color: "white", fontWeight: 700, fontSize: "13px", margin: "0 0 4px" }}>
            See something that violates these guidelines?
          </p>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", margin: "0 0 12px" }}>
            Use the report button on any listing or contact us directly
          </p>
          <a
            href={`mailto:${contact}`}
            style={{
              display: "inline-block",
              padding: "8px 20px",
              background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
              borderRadius: 999,
              color: "white",
              fontWeight: 700,
              fontSize: "12px",
              textDecoration: "none",
            }}
          >
            {contact}
          </a>
        </div>
      </div>
    </div>
  );
}
