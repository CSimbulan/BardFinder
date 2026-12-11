"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Edit3, Music, Save, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CityAvatar } from "@/client/avatar/CityAvatar";
import { gearFor } from "@/client/avatar/draw";
import { useToast } from "@/client/components/Toast";
import { ME_QUERY, UPDATE_PROFILE } from "@/client/operations";
import { DailyQuests, StreakBadge } from "@/client/points/DailyQuests";
import type { MeQuery } from "@/gql/graphql";
import { genreInfo, genreLabel, PLAYER_NAME_MAX } from "@/lib/character";
import { GenrePicker } from "./GenrePicker";
import { ACHIEVEMENTS, SHOWS_PER_LEVEL } from "@/lib/progress";
import { SLOTS, storeItem } from "@/lib/store-catalog";

// The player's own profile, carried over from the old app, with the streak badge and Daily Quests.
// Left out: the owner dev tools (gone for good) and the paid upgrades (until they work).

type Profile = NonNullable<NonNullable<MeQuery["me"]>["profile"]>;

export function ProfileScreen() {
  const { data } = useQuery(ME_QUERY);
  const profile = data?.me?.profile;
  if (!profile) {
    return (
      <div style={{ padding: "1rem", maxWidth: 700, margin: "0 auto" }}>
        <div className="skeleton" style={{ height: 300, borderRadius: "1.5rem" }} />
      </div>
    );
  }
  return <Profile profile={profile} />;
}

const pillButton = (active: boolean): CSSProperties => ({
  flex: 1,
  padding: "9px",
  borderRadius: 999,
  fontWeight: 700,
  fontSize: "11px",
  border: "1px solid",
  cursor: "pointer",
  background: active ? "linear-gradient(135deg,#9cc6e6,#b9a6e3)" : "rgba(251,244,227,0.6)",
  color: active ? "#241c2b" : "#5d5163",
  borderColor: active ? "#9cc6e6" : "rgba(36,28,43,0.1)",
});

const roundIconButton: CSSProperties = {
  background: "rgba(36,28,43,0.08)",
  border: "1px solid rgba(36,28,43,0.12)",
  borderRadius: "50%",
  width: 28,
  height: 28,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#241c2b",
};

function Profile({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", genres: [] as string[] });
  const [tab, setTab] = useState<"info" | "gear" | "trophies">("info");
  const { show, toast } = useToast(3000);
  const [updateProfile, { loading: saving }] = useMutation(UPDATE_PROFILE);

  const gear = gearFor(profile.equipped);
  const shows = profile.checkInCount;
  const level = profile.level;
  const progress = ((shows % SHOWS_PER_LEVEL) / SHOWS_PER_LEVEL) * 100;
  const earned = ACHIEVEMENTS.filter((a) => shows >= a.req);

  const startEditing = () => {
    setForm({ name: profile.playerName, genres: [...profile.favoriteGenres] });
    setEditing(true);
  };
  const save = async () => {
    try {
      await updateProfile({ variables: { playerName: form.name, favoriteGenres: form.genres } });
      setEditing(false);
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto" }}>
      {toast}
      <div style={{ padding: "1rem 1rem 0" }}>
        {/* The character in the city */}
        <div style={{ position: "relative", marginBottom: 14 }}>
          <CityAvatar
            look={profile.character}
            gear={gear}
            name={profile.playerName}
            size={130}
            fps={8}
          />
          <div
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              zIndex: 20,
              background: "linear-gradient(135deg,#f2d184,#efb187)",
              borderRadius: 999,
              padding: "5px 14px",
              fontWeight: 900,
              fontSize: "13px",
              color: "#241c2b",
              boxShadow: "0 4px 14px rgba(242,209,132,0.45)",
              fontFamily: "'Space Mono', monospace",
            }}
          >
            Lvl {level}
          </div>
          <Link
            href="/edit-character"
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              zIndex: 20,
              background: "rgba(251,244,227,0.9)",
              border: "1px solid rgba(156,198,230,0.6)",
              borderRadius: 999,
              padding: "8px 16px",
              color: "#2f6584",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              textDecoration: "none",
            }}
          >
            ✏️ Edit Character
          </Link>
        </div>

        {/* Stats */}
        <div
          style={{
            background: "rgba(251,244,227,0.9)",
            border: "1px solid rgba(156,198,230,0.18)",
            borderRadius: "1.25rem",
            padding: "14px 16px",
            marginBottom: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {editing ? (
                <input
                  aria-label="Display Name"
                  value={form.name}
                  maxLength={PLAYER_NAME_MAX}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  style={{
                    fontSize: "1.1rem",
                    fontWeight: 800,
                    border: "2px solid #9cc6e6",
                    borderRadius: 8,
                    padding: "3px 10px",
                    fontFamily: "'Space Mono', monospace",
                    background: "rgba(36,28,43,0.08)",
                    color: "#241c2b",
                    outline: "none",
                    width: 190,
                  }}
                />
              ) : (
                <h1
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    fontWeight: 900,
                    fontSize: "1.2rem",
                    color: "#241c2b",
                    margin: 0,
                  }}
                >
                  {profile.playerName}
                </h1>
              )}
              <button
                type="button"
                aria-label={editing ? "Save" : "Edit Profile"}
                title={editing ? "Save" : "Edit Profile"}
                onClick={editing ? save : startEditing}
                disabled={saving}
                style={roundIconButton}
              >
                {editing ? <Save size={13} /> : <Edit3 size={13} />}
              </button>
              {editing && (
                <button
                  type="button"
                  aria-label="Cancel"
                  title="Cancel"
                  onClick={() => setEditing(false)}
                  style={{
                    ...roundIconButton,
                    background: "rgba(242,178,166,0.15)",
                    border: "1px solid rgba(242,178,166,0.3)",
                    color: "#a83a2a",
                    fontSize: 13,
                  }}
                >
                  ✕
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={balancePill("linear-gradient(135deg,#f2d184,#efb187)")}>
                <span aria-hidden="true">⭐</span> {profile.points.toLocaleString()}
                <span className="sr-only"> points</span>
              </div>
              <div style={balancePill("linear-gradient(135deg,#b9a6e3,#b9a6e3)")}>
                <span aria-hidden="true">💎</span> {profile.coins.toLocaleString()}
                <span className="sr-only"> coins</span>
              </div>
            </div>
          </div>
          <StreakBadge />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="xp-bar" style={{ flex: 1 }}>
              <div className="xp-bar-fill" style={{ width: `${progress}%` }} />
            </div>
            <span style={{ color: "#5d5163", fontSize: "10px", flexShrink: 0 }}>
              {SHOWS_PER_LEVEL - (shows % SHOWS_PER_LEVEL)} shows to Lvl {level + 1}
            </span>
          </div>
          <p style={{ color: "#5d5163", fontSize: "11px", margin: "4px 0 0" }}>
            {shows} shows attended
          </p>
        </div>

        <DailyQuests />

        <Link
          href="/profile/artist"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            margin: "0 0 16px",
            padding: "12px 16px",
            background: "rgba(185,166,227,0.1)",
            border: "1px solid rgba(185,166,227,0.35)",
            borderRadius: "1rem",
            textDecoration: "none",
          }}
        >
          <span aria-hidden style={{ fontSize: "1.4rem" }}>
            🎸
          </span>
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", color: "#241c2b", fontWeight: 800, fontSize: "14px" }}>
              Artist Profile
            </span>
            <span style={{ display: "block", color: "#241c2b", fontSize: "12px" }}>
              Play in a band? Get invited to lineups.
            </span>
          </span>
          <span aria-hidden style={{ color: "#5a4a94" }}>
            →
          </span>
        </Link>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          {(
            [
              ["info", "👤 Info"],
              ["gear", "🎽 Gear"],
              ["trophies", "🏆 Trophies"],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              style={pillButton(tab === t)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "info" && (
          <div className="game-card" style={{ padding: "1.25rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Music size={15} color="#2f6584" aria-hidden="true" />
              <h2 style={cardHeading}>Fave Genres</h2>
              {!editing && profile.favoriteGenres.length > 0 && (
                <button
                  type="button"
                  aria-label="Edit genres"
                  title="Edit genres"
                  onClick={startEditing}
                  style={{ ...roundIconButton, marginLeft: "auto" }}
                >
                  <Edit3 size={13} />
                </button>
              )}
            </div>
            {editing ? (
              <div>
                <GenrePicker
                  selected={form.genres}
                  onChange={(genres) => setForm((f) => ({ ...f, genres }))}
                />
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving}
                    style={{
                      flex: 1,
                      background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
                      border: "none",
                      borderRadius: 999,
                      padding: "9px",
                      color: "#241c2b",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    style={{
                      flex: 1,
                      background: "rgba(36,28,43,0.06)",
                      border: "1px solid rgba(36,28,43,0.1)",
                      borderRadius: 999,
                      padding: "9px",
                      color: "#5d5163",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {profile.favoriteGenres.map((g) => (
                  <span key={g} className="pill pill-cyan" style={{ textTransform: "capitalize" }}>
                    <span aria-hidden="true">{genreInfo(g)?.emoji}</span> {genreLabel(g)}
                  </span>
                ))}
                {profile.favoriteGenres.length === 0 && (
                  <button
                    type="button"
                    onClick={startEditing}
                    style={{
                      background: "none",
                      border: "1px dashed rgba(36,28,43,0.15)",
                      borderRadius: 999,
                      padding: "4px 14px",
                      color: "#5d5163",
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    + Add genres
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "gear" && (
          <div className="game-card" style={{ padding: "1.25rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <h2 style={cardHeading}>Equipped Gear</h2>
              <Link
                href="/store"
                style={{
                  background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
                  borderRadius: 999,
                  padding: "5px 12px",
                  color: "#241c2b",
                  fontWeight: 700,
                  fontSize: "11px",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  textDecoration: "none",
                }}
              >
                <ShoppingBag size={11} aria-hidden="true" /> Shop
              </Link>
            </div>
            {SLOTS.map((slot) => {
              const id = profile.equipped[slot];
              const item = id ? storeItem(id) : undefined;
              return (
                <div
                  key={slot}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "9px 0",
                    borderBottom: "1px solid rgba(36,28,43,0.05)",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#5d5163",
                      fontWeight: 600,
                      textTransform: "capitalize",
                    }}
                  >
                    {slot}
                  </span>
                  {item ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          background: item.color,
                          border: "1px solid rgba(36,28,43,0.2)",
                        }}
                      />
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#241c2b" }}>
                        {item.name}
                      </span>
                    </div>
                  ) : (
                    <span
                      style={{
                        fontSize: "11px",
                        color: "#5d5163",
                        fontStyle: "italic",
                      }}
                    >
                      Empty
                    </span>
                  )}
                </div>
              );
            })}
            <Link
              href="/edit-character"
              style={{
                display: "block",
                textAlign: "center",
                width: "100%",
                marginTop: 12,
                padding: "10px",
                background: "rgba(156,198,230,0.1)",
                border: "1px solid rgba(156,198,230,0.3)",
                borderRadius: "0.875rem",
                color: "#2f6584",
                fontWeight: 700,
                fontSize: "12px",
                textDecoration: "none",
                boxSizing: "border-box",
              }}
            >
              ✏️ Edit &amp; Equip Items
            </Link>
          </div>
        )}

        {tab === "trophies" && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div className="xp-bar" style={{ flex: 1 }}>
                <div
                  className="xp-bar-fill"
                  style={{ width: `${(earned.length / ACHIEVEMENTS.length) * 100}%` }}
                />
              </div>
              <span style={{ color: "#5d5163", fontSize: "12px", fontWeight: 700 }}>
                {earned.length}/{ACHIEVEMENTS.length}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
              {ACHIEVEMENTS.map((a) => {
                const unlocked = shows >= a.req;
                return (
                  <div
                    key={a.type}
                    style={{
                      background: unlocked ? `${a.color}12` : "rgba(251,244,227,0.7)",
                      border: `1px solid ${unlocked ? `${a.color}40` : "#5d5163"}`,
                      borderRadius: "1rem",
                      padding: "14px 10px",
                      textAlign: "center",
                      opacity: unlocked ? 1 : 0.5,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        margin: "0 auto 8px",
                        background: unlocked
                          ? `linear-gradient(135deg,${a.color},${a.color}88)`
                          : "rgba(36,28,43,0.05)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "1.3rem",
                      }}
                    >
                      {a.icon}
                    </div>
                    <p
                      style={{
                        color: "#241c2b",
                        fontWeight: 700,
                        margin: "0 0 2px",
                        fontSize: "11px",
                        fontFamily: "'Space Mono', monospace",
                      }}
                    >
                      {a.title}
                    </p>
                    <p style={{ color: "#5d5163", margin: 0, fontSize: "9px" }}>{a.req} shows</p>
                    {unlocked && (
                      <div
                        style={{ marginTop: 4, fontSize: "10px", color: a.color, fontWeight: 700 }}
                      >
                        ✓ Unlocked
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const cardHeading: CSSProperties = {
  color: "#241c2b",
  fontFamily: "'Space Mono', monospace",
  fontWeight: 800,
  margin: 0,
  fontSize: "0.95rem",
};

const balancePill = (background: string): CSSProperties => ({
  background,
  borderRadius: 999,
  padding: "5px 14px",
  fontWeight: 800,
  color: "#241c2b",
  fontSize: "13px",
});
