"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { BarChart3 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CityAvatar } from "@/client/avatar/CityAvatar";
import { gearFor } from "@/client/avatar/draw";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { FRIENDS_QUERY, PLAYER_QUERY, REMOVE_FRIEND } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { genreColor, showDay, showTime } from "@/lib/events";
import { ACHIEVEMENTS } from "@/lib/progress";
import { cardStyle, RemoveFriendDialog } from "./shared";

// A friend's profile (new; the old app had none): their character, level, trophies and the shows
// they're going to. Only friends can open it.

export function FriendScreen({ id }: { id: string }) {
  const router = useRouter();
  const { data, loading, error } = useQuery(PLAYER_QUERY, { variables: { id } });
  const [remove, { loading: removing }] = useMutation(REMOVE_FRIEND, {
    refetchQueries: [FRIENDS_QUERY],
  });
  const { show, toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const friend = data?.player;

  if (!friend) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          padding: "1rem",
        }}
      >
        {loading ? (
          <div
            style={{
              width: 40,
              height: 40,
              border: "4px solid rgba(156,198,230,0.3)",
              borderTop: "4px solid #9cc6e6",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
            }}
          />
        ) : (
          <div style={{ textAlign: "center" }}>
            <p style={{ color: "#241c2b" }}>
              {error ? "You can only see your friends' profiles." : "Player not found."}
            </p>
            <Link href="/friends" style={{ color: "#2f6584", fontWeight: 700 }}>
              Back to Friends
            </Link>
          </div>
        )}
      </div>
    );
  }

  const earned = new Set(friend.achievements ?? []);
  const shows = friend.goingTo ?? [];

  return (
    <div className="page-enter" style={{ padding: "0 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>
      {toast}
      <PageHeader
        title={friend.playerName}
        subtitle={friend.relation === "FRIENDS" ? "Friend" : "Player"}
      />
      <div style={{ margin: "16px 0" }}>
        <CityAvatar
          look={friend.character}
          gear={gearFor(friend.equipped)}
          name={friend.playerName}
          size={110}
        />
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 16 }}>
        <span className="pill pill-cyan">Level {friend.level}</span>
        <span className="pill pill-cyan">🏆 {earned.size} trophies</span>
      </div>

      <h2 className="section-title">FAVE GENRES</h2>
      {friend.favoriteGenres.length === 0 ? (
        <p style={{ color: "#5d5163", fontSize: "13px", margin: "0 0 16px" }}>
          {friend.playerName} hasn&apos;t picked any yet.
        </p>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
          {friend.favoriteGenres.map((g) => (
            <span
              key={g}
              className="h-chip"
              style={{
                background: `${genreColor(g)}40`,
                borderColor: genreColor(g),
                textTransform: "capitalize",
              }}
            >
              {genreLabel(g)}
            </span>
          ))}
        </div>
      )}
      <Link
        href={`/friends/${friend.id}/stats`}
        className="h-btn h-btn--cream"
        style={{ width: "100%", marginBottom: 20 }}
      >
        <BarChart3 size={18} strokeWidth={2.4} aria-hidden /> Stat sheet
      </Link>

      <h2 className="section-title">TROPHIES</h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 8,
          marginBottom: 20,
        }}
      >
        {ACHIEVEMENTS.map((a) => {
          const has = earned.has(a.type);
          return (
            <div
              key={a.type}
              title={a.desc}
              style={{
                background: has ? `${a.color}15` : "rgba(36,28,43,0.04)",
                border: `1px solid ${has ? `${a.color}50` : "rgba(36,28,43,0.12)"}`,
                borderRadius: "1rem",
                padding: "10px 6px",
                textAlign: "center",
                opacity: has ? 1 : 0.45,
              }}
            >
              <div
                aria-hidden
                style={{ fontSize: "1.5rem", filter: has ? "none" : "grayscale(1)" }}
              >
                {a.icon}
              </div>
              <p style={{ color: "#241c2b", fontSize: "11px", fontWeight: 700, margin: "4px 0 0" }}>
                {a.title}
              </p>
              <p className="sr-only">{has ? "Earned" : "Not earned yet"}</p>
            </div>
          );
        })}
      </div>

      <h2 className="section-title">GOING TO</h2>
      {shows.length === 0 ? (
        <p style={{ color: "#5d5163", fontSize: "13px", margin: "0 0 20px" }}>
          {friend.playerName} isn&apos;t going to any upcoming shows yet.
        </p>
      ) : (
        <div style={{ marginBottom: 20 }}>
          {shows.map((e) => {
            const color = genreColor(e.genres[0]);
            return (
              <Link
                key={e.id}
                href={`/event/${e.id}`}
                style={{
                  ...cardStyle,
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                  textDecoration: "none",
                  borderLeft: `3px solid ${color}`,
                }}
              >
                <div style={{ textAlign: "center", minWidth: 52 }}>
                  <p style={{ color, fontWeight: 900, fontSize: "11px", margin: 0 }}>
                    {showDay(e.startsAt)}
                  </p>
                  <p style={{ color: "#241c2b", fontSize: "11px", margin: 0 }}>
                    {showTime(e.startsAt)}
                  </p>
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ color: "#241c2b", fontWeight: 800, fontSize: "14px", margin: 0 }}>
                    {e.title}
                  </p>
                  <p style={{ color: "#241c2b", fontSize: "12px", margin: 0 }}>
                    {e.artistName} · {e.venue.name}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* An admin looking at someone who isn't their friend has nothing to remove. */}
      {friend.relation === "FRIENDS" && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="bf-button bf-button-outlined"
          style={{ width: "100%" }}
        >
          Remove Friend
        </button>
      )}

      <RemoveFriendDialog
        friend={confirming ? friend : null}
        busy={removing}
        onClose={() => setConfirming(false)}
        onRemove={async () => {
          try {
            await remove({ variables: { playerId: friend.id } });
            router.push("/friends");
          } catch (err) {
            setConfirming(false);
            show(errorMessage(err), "red");
          }
        }}
      />
    </div>
  );
}
