"use client";

import { useQuery } from "@apollo/client/react";
import { signOutAction } from "@/app/auth-actions";
import { ME_QUERY } from "@/client/operations";
import { LogoMark } from "./brand-art";
import { ChangePasswordForm, VerifyEmailBanner } from "./auth-forms";
import { Notice, secondaryButtonStyle } from "./auth-ui";

// Signed-in home for the foundation milestone: the player's stats (read through GraphQL), the
// password form and Sign Out. The map, profile and settings pages replace it as they're ported.

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div
      style={{
        flex: 1,
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "0.875rem",
        padding: "10px 8px",
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontFamily: "Poppins,sans-serif",
          fontWeight: 900,
          fontSize: "1.2rem",
          color: "white",
        }}
      >
        {value}
      </div>
      <div
        style={{
          color: "rgba(255,255,255,0.45)",
          fontSize: "10px",
          fontWeight: 700,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
        }}
      >
        {label}
      </div>
    </div>
  );
}

export function Home({
  email,
  verified,
  passwordSaved,
}: {
  email: string;
  verified: boolean;
  passwordSaved: boolean;
}) {
  const { data, loading, error } = useQuery(ME_QUERY);
  const profile = data?.me?.profile;
  const username = data?.me?.username;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse at 50% -10%, #1e3a5f 0%, #0f172a 45%, #0a0a1e 100%)",
      }}
    >
      {!verified && <VerifyEmailBanner email={email} />}
      <main
        className="page-enter"
        style={{
          maxWidth: 480,
          margin: "0 auto",
          padding: "2rem 1rem 4rem",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <LogoMark size={44} />
          <div>
            <h1
              style={{
                fontFamily: "Poppins,sans-serif",
                fontWeight: 900,
                fontSize: "1.4rem",
                margin: 0,
                color: "white",
              }}
            >
              {profile ? `Hey, ${profile.playerName}` : "BardFinder"}
            </h1>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "12px", margin: 0 }}>
              {username ? `${username} · ${email}` : email}
            </p>
          </div>
        </div>

        {passwordSaved && (
          <Notice tone="success">Password saved. Other devices were signed out.</Notice>
        )}

        <section className="game-card" style={{ padding: "18px 16px" }}>
          <h2 className="section-title">Your Stats</h2>
          {error && (
            <Notice tone="error">Couldn&apos;t load your profile. Refresh to try again.</Notice>
          )}
          {loading && <div className="skeleton" style={{ height: 64 }} />}
          {profile && (
            <>
              <div style={{ display: "flex", gap: 8 }}>
                <Stat label="Level" value={profile.level} />
                <Stat label="Points" value={profile.points} />
                <Stat label="Coins" value={profile.coins} />
              </div>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "12px", margin: "12px 0 0" }}>
                Friend code: <span className="pill pill-cyan">{profile.friendCode}</span>
              </p>
            </>
          )}
          <p
            style={{
              color: "rgba(255,255,255,0.4)",
              fontSize: "12px",
              margin: "12px 0 0",
              lineHeight: 1.5,
            }}
          >
            The map, events and your character are on their way in the next updates.
          </p>
        </section>

        <section className="game-card" style={{ padding: "18px 16px" }}>
          <h2 className="section-title">Change Password</h2>
          <ChangePasswordForm />
        </section>

        <form action={signOutAction}>
          <button type="submit" style={secondaryButtonStyle}>
            Sign Out
          </button>
        </form>
      </main>
    </div>
  );
}
