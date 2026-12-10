"use client";

import { useEffect, useRef } from "react";
import { genreInfo } from "@/lib/character";
import { BARE_OUTFIT } from "@/lib/character";
import type { PlayerFieldsFragment } from "@/gql/graphql";

// Pieces the Friends page and a friend's profile share.

export type FriendPlayer = PlayerFieldsFragment;

/** The old Friends page's round avatar: their first favourite genre's emoji on their outfit colour. */
export function FriendAvatar({
  player,
  size = 48,
}: {
  player: Pick<FriendPlayer, "favoriteGenres"> & { character?: { outfit: string } | null };
  size?: number;
}) {
  const genre = genreInfo(player.favoriteGenres[0] ?? "");
  // A bare bard has no outfit colour to show: a plain slate instead.
  const outfit = player.character?.outfit;
  const color = !outfit || outfit === BARE_OUTFIT ? "#334155" : outfit;
  return (
    <div
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: `linear-gradient(135deg, ${color}, ${color}88)`,
        border: "2px solid rgba(34,211,238,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.45,
        flexShrink: 0,
        boxShadow: `0 0 12px ${color}40`,
      }}
    >
      {genre?.emoji ?? "🎵"}
    </div>
  );
}

export const cardStyle = {
  background: "rgba(10,10,30,0.9)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "1.25rem",
  padding: "1rem",
  marginBottom: 10,
} as const;

/** Asks before removing a friend: Keep Friend (blue outlined) or Remove (red). */
export function RemoveFriendDialog({
  friend,
  busy,
  onRemove,
  onClose,
}: {
  friend: { playerName: string } | null;
  busy: boolean;
  onRemove: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (friend && !dialog.open) dialog.showModal();
    if (!friend && dialog.open) dialog.close();
  }, [friend]);

  return (
    <dialog ref={ref} aria-labelledby="remove-friend-title" className="bf-dialog" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h2
          id="remove-friend-title"
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "1.2rem",
            margin: 0,
          }}
        >
          Remove {friend?.playerName}?
        </h2>
        <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
          You&apos;ll stop seeing each other&apos;s shows and trophies. You can add each other again
          with a friend code.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button
            type="button"
            className="bf-button bf-button-outlined"
            onClick={() => ref.current?.close()}
          >
            Keep Friend
          </button>
          <button
            type="button"
            className="bf-button bf-button-danger"
            disabled={busy}
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
      </div>
    </dialog>
  );
}
