"use client";

import { useEffect, useRef } from "react";
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  drawAvatarFrame,
  type AvatarGear,
  type AvatarLook,
} from "./draw";

/**
 * The pixel character walking on the spot (the old app's WalkingAvatarCanvas). Standing still for
 * people who ask their system for less motion. Decorative: pages name the player in text.
 */
export function WalkingAvatar({
  look,
  gear,
  size = 64,
  fps = 8,
}: {
  look: AvatarLook | null | undefined;
  gear?: AvatarGear;
  size?: number;
  fps?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Redraw only when the look or gear really changes, not on every new object.
  const key = JSON.stringify([look ?? {}, gear ?? {}]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const [currentLook, currentGear] = JSON.parse(key) as [AvatarLook, AvatarGear];
    let frame = 0;
    const draw = () => {
      drawAvatarFrame(ctx, frame, currentLook, currentGear);
      frame = (frame + 1) % 4;
    };
    draw();
    // fps 0 stands the character still (idle).
    if (fps <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(draw, 1000 / fps);
    return () => clearInterval(timer);
  }, [key, fps]);

  return (
    <canvas
      ref={canvasRef}
      width={AVATAR_WIDTH}
      height={AVATAR_HEIGHT}
      aria-hidden="true"
      style={{ width: size, height: size * 1.75, imageRendering: "pixelated", display: "block" }}
    />
  );
}
