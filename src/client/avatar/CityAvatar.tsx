"use client";

import type { AvatarGear, AvatarLook } from "./draw";
import { WalkingAvatar } from "./WalkingAvatar";

// The character on the H stage: a cream wall with a rust stripe, a sky-blue backdrop and a
// wooden floor, all ink-outlined. Used on the profile, the store and a friend's page.

export function CityAvatar({
  look,
  gear = {},
  name = "",
  size = 120,
  fps = 8,
  bleed = false,
}: {
  /** Edge to edge, as the My Bard hero, instead of a card. */
  bleed?: boolean;
  look: AvatarLook | null | undefined;
  gear?: AvatarGear;
  /** Shown in a tag under the character. */
  name?: string;
  /**
   * The character's width; it's 1.75 times as tall. At most 130 with a name tag, or the 300px
   * scene cuts off the top of the head.
   */
  size?: number;
  fps?: number;
}) {
  return (
    <div
      className={bleed ? undefined : "h-stk"}
      style={{
        position: "relative",
        width: "100%",
        height: 300,
        ...(bleed ? { borderBottom: "3px solid #241c2b" } : {}),
        overflow: "hidden",
        padding: 0,
        background: "#fbf4e3",
      }}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 70,
          height: 8,
          background: "#c8714f",
          borderTop: "2.5px solid #241c2b",
          borderBottom: "2.5px solid #241c2b",
        }}
      />
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 80,
          bottom: 60,
          background: "#9cc6e6",
        }}
      />
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 60,
          background: "repeating-linear-gradient(90deg, #ecdfc2 0 24px, #e2d2b0 24px 48px)",
          borderTop: "2.5px solid #241c2b",
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: 30,
          zIndex: 1,
        }}
      >
        <div
          aria-hidden
          style={{
            position: "absolute",
            bottom: 34,
            left: "50%",
            transform: "translateX(-50%)",
            width: size * 0.6,
            height: 10,
            borderRadius: "50%",
            background: "rgba(36,28,43,0.25)",
          }}
        />
        {/* Your bard render goes here: set --bard-art in src/app/art.css */}
        <div className="bard-stage">
          <div className={fps <= 0 ? "bard-fallback bf-breathe" : "bard-fallback"}>
            <WalkingAvatar look={look} gear={gear} size={size} fps={fps} />
          </div>
          <div className="bard-art" aria-hidden />
        </div>
        {name && (
          <div
            className="h-stk"
            style={{
              marginTop: 6,
              padding: "2px 12px",
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            {name}
          </div>
        )}
      </div>
    </div>
  );
}
