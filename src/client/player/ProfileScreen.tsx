"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { StoreLink } from "@/client/components/StoreLink";
import {
  Menu,
  BarChart3,
  ChevronRight,
  Edit3,
  Guitar,
  Music,
  Save,
  ShoppingBag,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CityAvatar } from "@/client/avatar/CityAvatar";
import { gearFor } from "@/client/avatar/draw";
import { useToast } from "@/client/components/Toast";
import { ME_QUERY, UPDATE_PROFILE } from "@/client/operations";
import { DailyQuests, StreakBadge } from "@/client/points/DailyQuests";
import type { MeQuery } from "@/gql/graphql";
import { genreLabel, PLAYER_NAME_MAX } from "@/lib/character";
import { GenrePicker } from "./GenrePicker";
import { ACHIEVEMENTS, XP_PER_LEVEL, xpInLevel } from "@/lib/progress";
import { SLOTS, storeItem, type Emote } from "@/lib/store-catalog";
import { EmoteBar } from "./Emotes";

// My Bard, the player's own profile in the H style: the character on stage, a name plate with
// the level bar, the trophy shelf, Daily Quests, then genres, gear and trophies.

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
  return <Profile profile={profile} owned={data?.me?.ownedItemIds ?? []} />;
}

const roundIconButton: CSSProperties = {
  background: "#fbf4e3",
  border: "2px solid #241c2b",
  borderRadius: "50%",
  width: 30,
  height: 30,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#241c2b",
};

function Profile({ profile, owned }: { profile: Profile; owned: string[] }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", genres: [] as string[] });
  const [tab, setTab] = useState<"info" | "gear" | "trophies">("info");
  const { show, toast } = useToast(3000);
  const [updateProfile, { loading: saving }] = useMutation(UPDATE_PROFILE);

  const gear = gearFor(profile.equipped);
  const shows = profile.checkInCount;
  const level = profile.level;
  const into = xpInLevel(profile.xp);
  const progress = (into / XP_PER_LEVEL) * 100;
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

  const shelf = earned.slice(-3).reverse();

  // An emote plays once on the bard, then it goes back to idle.
  const [emote, setEmote] = useState<Emote["move"] | null>(null);
  const play = (move: Emote["move"]) => {
    setEmote(null);
    requestAnimationFrame(() => setEmote(move));
    window.setTimeout(() => setEmote((m) => (m === move ? null : m)), 1600);
  };

  return (
    <div className="page-enter" style={{ paddingBottom: "7rem", maxWidth: 700, margin: "0 auto" }}>
      {toast}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "14px 14px 4px",
          background: "#fbf4e3",
        }}
      >
        <Link href="/stats" aria-label="Stat sheet" className="h-stk" style={SQUARE}>
          <BarChart3 size={22} strokeWidth={2.2} aria-hidden />
        </Link>
        <button
          type="button"
          aria-label="More"
          className="h-stk"
          style={{ ...SQUARE, cursor: "pointer", color: "#241c2b" }}
          onClick={() => window.dispatchEvent(new Event("bf-more"))}
        >
          <Menu size={24} strokeWidth={2.4} aria-hidden />
        </button>
        <span
          className="h-lbl"
          style={{ flex: 1, textAlign: "center", color: "#241c2b", letterSpacing: "0.2em" }}
        >
          My bard
        </span>
        <StoreLink points={profile.points} />
      </div>

      <div className={emote ? `bf-emote-${emote}` : undefined}>
        <CityAvatar look={profile.character} gear={gear} size={130} fps={0} bleed />
      </div>
      <div style={{ padding: "0 14px" }}>
        <section
          className="h-stk"
          style={{
            marginTop: 14,
            padding: "12px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {editing ? (
              <input
                aria-label="Display Name"
                value={form.name}
                maxLength={PLAYER_NAME_MAX}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="dark-input"
                style={{ width: 190, padding: "6px 10px", fontWeight: 700 }}
              />
            ) : (
              <h1 className="h-disp" style={{ margin: 0, fontSize: 24, lineHeight: 1 }}>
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
              {editing ? <Save size={14} aria-hidden /> : <Edit3 size={14} aria-hidden />}
            </button>
            {editing && (
              <button
                type="button"
                aria-label="Cancel"
                title="Cancel"
                onClick={() => setEditing(false)}
                style={roundIconButton}
              >
                <X size={14} aria-hidden />
              </button>
            )}
            <span
              style={{
                marginLeft: "auto",
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 6px",
                background: "#241c2b",
                color: "#f2d184",
                borderRadius: 3,
              }}
            >
              LV {level}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                flex: 1,
                height: 12,
                border: "2.5px solid #241c2b",
                borderRadius: 7,
                background: "#f2e8d3",
                overflow: "hidden",
              }}
            >
              <span
                style={{
                  display: "block",
                  width: `${progress}%`,
                  height: "100%",
                  background: "repeating-linear-gradient(90deg, #f2d184 0 10px, #e9c46d 10px 12px)",
                }}
              />
            </span>
            <span style={{ fontSize: 10, fontWeight: 700 }}>
              {into} / {XP_PER_LEVEL} XP
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, fontSize: 11 }}>
            <span className="h-chip" style={{ height: 28, cursor: "default" }}>
              {shows} shows
            </span>
            <span
              className="h-chip"
              style={{ height: 28, cursor: "default", background: "#b9a6e3" }}
            >
              {profile.coins.toLocaleString()} gems
            </span>
            <Link
              href="/friends#add-friend"
              className="h-chip"
              aria-label={`Your friend code, ${profile.friendCode}`}
              style={{
                height: 28,
                marginLeft: "auto",
                textDecoration: "none",
                letterSpacing: "0.12em",
              }}
            >
              {profile.friendCode}
            </Link>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Link
              href="/edit-character"
              className="h-btn"
              style={{ flex: 1, minHeight: 42, fontSize: 12 }}
            >
              Change outfit
            </Link>
            <Link
              href="/stats"
              className="h-btn h-btn--cream"
              style={{ flex: 1, minHeight: 42, fontSize: 12 }}
            >
              Stat sheet
            </Link>
          </div>
        </section>

        <div style={{ marginTop: 12 }}>
          <StreakBadge />
        </div>

        <p className="h-lbl" style={{ margin: "18px 2px 8px" }}>
          Emotes
        </p>
        <EmoteBar owned={owned} playing={emote} onPlay={play} />

        <p className="h-lbl" style={{ margin: "18px 2px 8px" }}>
          Trophy shelf
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 10,
            borderBottom: "6px solid #b07d57",
            paddingBottom: 6,
          }}
        >
          {[0, 1, 2].map((i) => {
            const t = shelf[i];
            return (
              <div
                key={i}
                className="h-stk"
                style={{
                  height: 72,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  background: t ? SHELF[i] : "#f2e8d3",
                  opacity: t ? 1 : 0.6,
                  textAlign: "center",
                  padding: "0 4px",
                }}
              >
                <Trophy size={22} strokeWidth={2.2} aria-hidden />
                <span style={{ fontSize: 10, fontWeight: 700, lineHeight: 1.15 }}>
                  {t ? t.title : "Empty"}
                </span>
              </div>
            );
          })}
        </div>

        <p className="h-lbl" style={{ margin: "18px 2px 8px" }}>
          Active quests
        </p>
        <DailyQuests />

        <Link
          href="/profile/artist"
          className="h-stk"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            margin: "0 0 16px",
            padding: "10px 12px",
            textDecoration: "none",
          }}
        >
          <span style={{ ...ICON_BOX, background: "#b9a6e3" }}>
            <Guitar size={19} strokeWidth={2.2} aria-hidden />
          </span>
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>Artist Profile</span>
            <span style={{ display: "block", color: "#5d5163", fontSize: 12 }}>
              Play in a band? Get invited to lineups.
            </span>
          </span>
          <ChevronRight size={20} aria-hidden />
        </Link>

        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          {(
            [
              ["info", "Genres"],
              ["gear", "Gear"],
              ["trophies", "Trophies"],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              className="h-chip"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              style={{ flex: 1, justifyContent: "center" }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "info" && (
          <div className="h-stk" style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Music size={16} aria-hidden="true" />
              <h2 style={cardHeading}>Fave genres</h2>
              {!editing && profile.favoriteGenres.length > 0 && (
                <button
                  type="button"
                  aria-label="Edit genres"
                  title="Edit genres"
                  onClick={startEditing}
                  style={{ ...roundIconButton, marginLeft: "auto" }}
                >
                  <Edit3 size={14} aria-hidden />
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
                    className="h-btn"
                    style={{ flex: 1, minHeight: 40 }}
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="h-btn h-btn--cream"
                    style={{ flex: 1, minHeight: 40 }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {profile.favoriteGenres.map((g) => (
                  <span
                    key={g}
                    className="h-chip"
                    style={{
                      height: 30,
                      cursor: "default",
                      textTransform: "capitalize",
                      background: "#9cc6e6",
                    }}
                  >
                    {genreLabel(g)}
                  </span>
                ))}
                {profile.favoriteGenres.length === 0 && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="h-chip"
                    style={{ borderStyle: "dashed" }}
                  >
                    + Add genres
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "gear" && (
          <div className="h-stk" style={{ padding: 14 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <h2 style={cardHeading}>Equipped gear</h2>
              <Link href="/store" className="h-chip" style={{ height: 30, background: "#f2d184" }}>
                <ShoppingBag size={14} aria-hidden="true" /> Shop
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
                    borderBottom: "2px dashed rgba(36,28,43,0.25)",
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      color: "#5d5163",
                      fontWeight: 700,
                      textTransform: "capitalize",
                    }}
                  >
                    {slot}
                  </span>
                  {item ? (
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          background: item.color,
                          border: "2px solid #241c2b",
                        }}
                      />
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{item.name}</span>
                    </span>
                  ) : (
                    <span style={{ fontSize: 11, color: "#5d5163" }}>Empty</span>
                  )}
                </div>
              );
            })}
            <Link
              href="/edit-character"
              className="h-btn h-btn--cream"
              style={{ width: "100%", marginTop: 12, minHeight: 42, fontSize: 12 }}
            >
              Edit &amp; equip items
            </Link>
          </div>
        )}

        {tab === "trophies" && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <span
                style={{
                  flex: 1,
                  height: 12,
                  border: "2.5px solid #241c2b",
                  borderRadius: 7,
                  background: "#f2e8d3",
                  overflow: "hidden",
                }}
              >
                <span
                  style={{
                    display: "block",
                    width: `${(earned.length / ACHIEVEMENTS.length) * 100}%`,
                    height: "100%",
                    background: "#a6d9b9",
                  }}
                />
              </span>
              <span style={{ fontSize: 12, fontWeight: 700 }}>
                {earned.length}/{ACHIEVEMENTS.length}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
              {ACHIEVEMENTS.map((a, i) => {
                const unlocked = shows >= a.req;
                return (
                  <div
                    key={a.type}
                    className="h-stk"
                    style={{
                      padding: "12px 8px",
                      textAlign: "center",
                      background: unlocked ? SHELF[i % SHELF.length] : "#f2e8d3",
                      opacity: unlocked ? 1 : 0.6,
                    }}
                  >
                    <Trophy
                      size={24}
                      strokeWidth={2.2}
                      aria-hidden
                      style={{ margin: "0 auto 6px" }}
                    />
                    <p style={{ fontWeight: 700, margin: "0 0 2px", fontSize: 11 }}>{a.title}</p>
                    <p style={{ margin: 0, fontSize: 9 }}>
                      {unlocked ? "Unlocked" : `${a.req} shows`}
                    </p>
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

const SQUARE = {
  width: 48,
  height: 48,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
  flexShrink: 0,
} as const;

const ICON_BOX = {
  width: 38,
  height: 38,
  borderRadius: 10,
  border: "2px solid #241c2b",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
} as const;

// The shelf's pastels, in order.
const SHELF = ["#f2d184", "#eea6bd", "#9cc6e6", "#a6d9b9", "#b9a6e3", "#efb187"];

/** The points coin. */

const cardHeading: CSSProperties = {
  color: "#241c2b",
  fontFamily: "'Space Mono', monospace",
  fontWeight: 800,
  margin: 0,
  fontSize: "0.95rem",
};
