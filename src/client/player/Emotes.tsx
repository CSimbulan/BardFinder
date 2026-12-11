"use client";

import { ChevronsUp, Guitar, Hand, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { EMOTES, type Emote } from "@/lib/store-catalog";

// Emotes: your bard's reactions on My Bard. Owned ones play when tapped; the rest link to the
// Store. Each plays the CSS animation bf-emote-<move> on the bard (see globals.css), so a sprite
// sheet for each can replace it later.

const ICONS: Record<Emote["move"], LucideIcon> = { wave: Hand, headbang: Guitar, jump: ChevronsUp };

export function EmoteIcon({ move, size = 24 }: { move: Emote["move"]; size?: number }) {
  const Icon = ICONS[move];
  return <Icon size={size} strokeWidth={2.4} aria-hidden />;
}

export function EmoteBar({
  owned,
  playing,
  onPlay,
}: {
  owned: string[];
  playing: Emote["move"] | null;
  onPlay: (move: Emote["move"]) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
      {EMOTES.map((e) =>
        owned.includes(e.id) ? (
          <button
            key={e.id}
            type="button"
            className="h-stk"
            aria-pressed={playing === e.move}
            onClick={() => onPlay(e.move)}
            style={{ ...TILE, background: playing === e.move ? "#f2d184" : "#fbf4e3" }}
          >
            <EmoteIcon move={e.move} size={26} />
            <span style={{ fontSize: 13, fontWeight: 700 }}>{e.name}</span>
          </button>
        ) : (
          <Link
            key={e.id}
            href="/store?tab=emotes"
            className="h-stk"
            aria-label={`${e.name}, locked: get it in the Store for ${e.price} points`}
            style={{ ...TILE, background: "#e2d8c4", opacity: 0.75, textDecoration: "none" }}
          >
            <EmoteIcon move={e.move} size={26} />
            <span style={{ fontSize: 13, fontWeight: 700 }}>{e.name}</span>
            <span style={{ fontSize: 11, fontWeight: 700 }}>{e.price} pts</span>
          </Link>
        ),
      )}
    </div>
  );
}

const TILE = {
  minHeight: 84,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 4,
  color: "#241c2b",
  cursor: "pointer",
  fontFamily: "inherit",
  textAlign: "center",
  padding: "8px 4px",
} as const;
