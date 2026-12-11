// Draws the walking pixel character on a 32×56 canvas, one of four walk frames at a time. Carried
// over unchanged from the old app's UserAvatarMarker (drawFrame), with types.
import { outfitColor } from "@/lib/character";
import { SLOTS, storeItem, type Slot } from "@/lib/store-catalog";

export const AVATAR_WIDTH = 32;
export const AVATAR_HEIGHT = 56;
export const WALK_FRAMES = 4;

/** The character's look (any part may be missing: defaults fill in). */
export type AvatarLook = {
  skin?: string;
  hair?: string;
  hairColor?: string;
  outfit?: string;
};

/** What they're wearing: the item and its colour per slot. */
export type AvatarGear = Partial<Record<Slot, { id: string; color: string }>>;

/** The gear for equipped item ids (as the API returns them; other keys are ignored). */
export function gearFor(equipped: Partial<Record<string, unknown>> | null | undefined): AvatarGear {
  const gear: AvatarGear = {};
  for (const slot of SLOTS) {
    const id = equipped?.[slot];
    const item = typeof id === "string" ? storeItem(id) : undefined;
    if (item) gear[slot] = { id: item.id, color: item.color };
  }
  return gear;
}

/** The colour that stands for the player (their shirt, else their outfit), as the old app used. */
export const playerColor = (look: AvatarLook | null | undefined, gear: AvatarGear) =>
  gear.shirt?.color ?? outfitColor(look);

/** A colour darkened by `amount` (0-1), for bare feet and shading. */
function darker(hex: string, amount: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  if (Number.isNaN(n) || hex.length !== 7) return hex;
  const f = (shift: number) => Math.round(((n >> shift) & 255) * (1 - amount));
  return `rgb(${f(16)},${f(8)},${f(0)})`;
}

/** Draw walk frame `frame` (0-3) of the character, filling the 32×56 canvas. */
export function drawAvatarFrame(
  ctx: CanvasRenderingContext2D,
  frame: number,
  look: AvatarLook = {},
  gear: AvatarGear = {},
) {
  ctx.clearRect(0, 0, AVATAR_WIDTH, AVATAR_HEIGHT);
  ctx.save();
  ctx.translate(0, 7); // room above the head for hats and the halo
  drawFigure(ctx, frame, look, gear);
  ctx.restore();
}

function drawFigure(
  ctx: CanvasRenderingContext2D,
  frame: number,
  char: AvatarLook,
  equipped: AvatarGear,
) {
  const skin = char.skin || "#EDB98A";
  const hairCol = char.hairColor || "#2a1a0a";
  // Clothes from the store, else the base outfit (bare skin by default) top to toe.
  const base = outfitColor({ ...char, skin });
  const outfit = equipped.shirt?.color || base;
  const pants = equipped.pants?.color || base;
  const shoe = equipped.shoes?.color || darker(base, 0.25);
  const hairType = char.hair || "short";
  const hatCol = equipped.hat?.color || null;
  const hatId = equipped.hat?.id || "";
  const accCol = equipped.accessory?.color || null;
  const accId = equipped.accessory?.id || "";

  const legA = [12, -12, -12, 12][frame % 4]!;
  const armA = [-10, 10, 10, -10][frame % 4]!;
  const bob = [0, -1, 0, -1][frame % 4]!;

  const save = () => ctx.save();
  const rest = () => ctx.restore();

  function rr(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(16, 47, 6, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Accessories behind the body (guitar, cape, vinyl)
  if (accCol) {
    save();
    ctx.translate(0, bob);
    ctx.fillStyle = accCol;
    if (accId.includes("guitar")) {
      ctx.fillStyle = accCol + "99";
      ctx.fillRect(2, 8, 3, 14);
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.ellipse(6, 24, 4, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(5, 19, 3, 3.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.arc(6, 23, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.lineWidth = 0.5;
      for (let s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.moveTo(2 + s * 0.8, 8);
        ctx.lineTo(5 + s * 0.3, 26);
        ctx.stroke();
      }
      ctx.fillStyle = accCol + "bb";
      ctx.fillRect(0, 7, 2, 1.5);
      ctx.fillRect(0, 9.5, 2, 1.5);
      ctx.fillRect(0, 12, 2, 1.5);
    } else if (accId.includes("cape")) {
      ctx.beginPath();
      ctx.moveTo(8, 16);
      ctx.lineTo(3, 32);
      ctx.lineTo(10, 30);
      ctx.lineTo(16, 34);
      ctx.lineTo(22, 30);
      ctx.lineTo(29, 32);
      ctx.lineTo(24, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.moveTo(8, 16);
      ctx.lineTo(6, 22);
      ctx.lineTo(9, 21);
      ctx.closePath();
      ctx.fill();
    } else if (accId.includes("vinyl")) {
      ctx.beginPath();
      ctx.arc(4, 22, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.arc(4, 22, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.arc(4, 22, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    rest();
  }

  // Arms
  save();
  ctx.translate(10, 19 + bob);
  ctx.rotate((armA * Math.PI) / 180);
  ctx.fillStyle = outfit;
  rr(-2, 0, 4, 10, 2);
  ctx.fillStyle = skin;
  rr(-2, 9, 4, 4, 2);
  rest();
  save();
  ctx.translate(22, 19 + bob);
  ctx.rotate((-armA * Math.PI) / 180);
  ctx.fillStyle = outfit;
  rr(-2, 0, 4, 10, 2);
  ctx.fillStyle = skin;
  rr(-2, 9, 4, 4, 2);
  rest();

  // Torso and collar
  save();
  ctx.translate(0, bob);
  ctx.fillStyle = outfit;
  rr(10, 16, 12, 14, 2);
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  rr(13, 16, 6, 3, 1);
  ctx.fillStyle = "rgba(0,0,0,0.1)";
  rr(10, 16, 2, 14, 1);
  rest();

  // Neck
  save();
  ctx.translate(0, bob);
  ctx.fillStyle = skin;
  rr(13, 12, 6, 5, 2);
  rest();

  // Head
  save();
  ctx.translate(0, bob);
  ctx.fillStyle = skin;
  rr(8, 3, 16, 12, 3);
  // cheeks
  ctx.fillStyle = "rgba(255,150,120,0.3)";
  ctx.beginPath();
  ctx.ellipse(11, 11, 2, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(21, 11, 2, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // eyes
  ctx.fillStyle = "white";
  rr(10, 6, 4, 3, 1);
  rr(18, 6, 4, 3, 1);
  ctx.fillStyle = "#1a1a2e";
  ctx.beginPath();
  ctx.arc(12, 7.5, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3b82f6";
  ctx.beginPath();
  ctx.arc(12, 7.5, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1a2e";
  ctx.beginPath();
  ctx.arc(20, 7.5, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3b82f6";
  ctx.beginPath();
  ctx.arc(20, 7.5, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.arc(11.4, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(19.4, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // mouth
  ctx.strokeStyle = "rgba(160,80,70,0.8)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(12, 11);
  ctx.quadraticCurveTo(16, 13, 20, 11);
  ctx.stroke();

  // Hair
  ctx.fillStyle = hairCol;
  if (hairType === "short") {
    rr(8, 2, 16, 5, 3);
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    rr(8, 2, 5, 2, 1);
  }
  if (hairType === "long") {
    rr(8, 2, 16, 5, 3);
    rr(8, 6, 3, 9, 1);
    rr(21, 6, 3, 9, 1);
  }
  if (hairType === "curly") {
    ctx.beginPath();
    ctx.arc(10, 5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(22, 5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hairType === "mohawk") {
    rr(14, -1, 4, 7, 2);
    rr(8, 4, 4, 3, 1);
    rr(20, 4, 4, 3, 1);
  }
  if (hairType === "bun") {
    rr(8, 3, 16, 4, 3);
    ctx.beginPath();
    ctx.arc(16, 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hat, over the hair
  if (hatCol) {
    ctx.fillStyle = hatCol;
    if (hatId.includes("crown")) {
      ctx.beginPath();
      ctx.moveTo(8, 5);
      ctx.lineTo(8, 1);
      ctx.lineTo(12, 4);
      ctx.lineTo(16, 0);
      ctx.lineTo(20, 4);
      ctx.lineTo(24, 1);
      ctx.lineTo(24, 5);
      ctx.closePath();
      ctx.fill();
      rr(8, 5, 16, 3, 1);
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath();
      ctx.arc(16, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (hatId.includes("tophat")) {
      rr(10, -4, 12, 8, 2);
      rr(6, 4, 20, 2.5, 1);
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      rr(10, -4, 5, 2, 1);
    } else if (hatId.includes("cowboy")) {
      rr(4, 4, 24, 2.5, 1);
      ctx.beginPath();
      ctx.arc(16, 2, 10, Math.PI, 0);
      ctx.fill();
    } else if (hatId.includes("beret")) {
      ctx.beginPath();
      ctx.ellipse(16, 3, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.ellipse(13, 1.5, 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (hatId.includes("halo")) {
      ctx.strokeStyle = hatCol + "60";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(16, -3, 11, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hatCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(16, -3, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hatCol + "30";
      ctx.beginPath();
      ctx.ellipse(16, -3, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Beanie, bucket hat, cap
      rr(8, -1, 16, 7, 5);
      rr(6, 5, 20, 2.5, 1);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      rr(8, -1, 6, 2, 2);
    }
  }

  // Accessories in front (shades, headphones, chain, camera, glow stick)
  if (accCol && !accId.includes("guitar") && !accId.includes("cape") && !accId.includes("vinyl")) {
    save();
    ctx.translate(0, bob);
    ctx.fillStyle = accCol;
    if (accId.includes("shades")) {
      rr(9, 6.5, 5, 2.5, 1.2);
      rr(18, 6.5, 5, 2.5, 1.2);
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      rr(9.3, 6.7, 4.4, 2.1, 1);
      rr(18.3, 6.7, 4.4, 2.1, 1);
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(14, 7.5);
      ctx.lineTo(18, 7.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(9, 7.5);
      ctx.lineTo(7, 6.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(23, 7.5);
      ctx.lineTo(25, 6.5);
      ctx.stroke();
    } else if (accId.includes("headphones")) {
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(16, 6, 9, Math.PI, 0);
      ctx.stroke();
      rr(6, 5, 4, 6, 2);
      rr(22, 5, 4, 6, 2);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      rr(7, 6.5, 2, 3, 1);
      rr(23, 6.5, 2, 3, 1);
    } else if (accId.includes("chain")) {
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(11 + i * 2.4, 17, 1.2, 0.8, 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(16, 19.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (accId.includes("camera")) {
      rr(20, 18, 8, 6, 1);
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.arc(24, 21, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(100,180,255,0.3)";
      ctx.beginPath();
      ctx.arc(24, 21, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accCol;
      rr(21, 16, 3, 3, 1);
    } else if (accId.includes("baton")) {
      rr(25, 12, 3, 14, 1.5);
      ctx.fillStyle = accCol + "88";
      ctx.beginPath();
      ctx.ellipse(26.5, 13, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(26, 19, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath();
      ctx.arc(25.2, 18.2, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    rest();
  }

  rest(); // head group

  // Legs
  save();
  ctx.translate(13, 30);
  ctx.rotate((legA * Math.PI) / 180);
  ctx.fillStyle = pants;
  rr(-3, 0, 6, 10, 2);
  ctx.fillStyle = shoe;
  rr(-4, 9, 7, 4, 2);
  rest();
  save();
  ctx.translate(19, 30);
  ctx.rotate((-legA * Math.PI) / 180);
  ctx.fillStyle = pants;
  rr(-3, 0, 6, 10, 2);
  ctx.fillStyle = shoe;
  rr(-3, 9, 7, 4, 2);
  rest();
}

/**
 * All four walk frames side by side (128×56) as an image URL, for a CSS sprite: drawn once instead
 * of every frame (the old map marker re-encoded the canvas six times a second).
 */
export function walkSprite(look: AvatarLook, gear: AvatarGear): string {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_WIDTH * WALK_FRAMES;
  canvas.height = AVATAR_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  for (let frame = 0; frame < WALK_FRAMES; frame++) {
    ctx.save();
    ctx.translate(frame * AVATAR_WIDTH, 0);
    ctx.beginPath();
    ctx.rect(0, 0, AVATAR_WIDTH, AVATAR_HEIGHT);
    ctx.clip();
    drawAvatarFrame(ctx, frame, look, gear);
    ctx.restore();
  }
  return canvas.toDataURL();
}
