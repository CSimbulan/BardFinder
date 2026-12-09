// The store items' icons: SVG shapes on a 32×32 grid, drawn in the item's colour. One copy, for
// the store, the character editor and the profile (the old app had four, slightly different).

const ICONS: Record<string, (c: string) => string> = {
  hat_beanie: (c) =>
    `<rect x="4" y="8" width="24" height="12" rx="12" fill="${c}"/><rect x="2" y="16" width="28" height="4" rx="2" fill="${c}"/>`,
  hat_cap: (c) =>
    `<path d="M4 18 Q16 6 28 18 L28 20 L4 20Z" fill="${c}"/><rect x="0" y="18" width="32" height="4" rx="2" fill="${c}"/>`,
  hat_cowboy: (c) =>
    `<path d="M8 16 Q16 4 24 16" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><rect x="0" y="18" width="32" height="4" rx="2" fill="${c}"/>`,
  hat_tophat: (c) =>
    `<rect x="8" y="4" width="16" height="16" rx="2" fill="${c}"/><rect x="4" y="18" width="24" height="4" rx="2" fill="${c}"/>`,
  hat_crown: (c) =>
    `<path d="M4 20 L4 10 L10 16 L16 6 L22 16 L28 10 L28 20Z" fill="${c}"/><rect x="4" y="20" width="24" height="3" rx="1" fill="${c}"/>`,
  hat_bucket: (c) =>
    `<path d="M6 20 Q6 6 16 6 Q26 6 26 20" fill="${c}"/><rect x="3" y="18" width="26" height="4" rx="2" fill="${c}"/>`,
  hat_beret: (c) =>
    `<ellipse cx="16" cy="13" rx="13" ry="9" fill="${c}"/><rect x="12" y="6" width="6" height="4" rx="2" fill="${c}"/>`,
  hat_halo: (c) =>
    `<ellipse cx="16" cy="10" rx="12" ry="4" fill="none" stroke="${c}" stroke-width="3"/><ellipse cx="16" cy="10" rx="12" ry="4" fill="${c}" opacity="0.3"/>`,
  shirt_black: (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/>`,
  shirt_band: (c) =>
    `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><rect x="10" y="14" width="12" height="8" rx="1" fill="rgba(255,255,255,0.15)"/>`,
  shirt_flannel: (c) =>
    `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><line x1="4" y1="16" x2="28" y2="16" stroke="rgba(255,255,255,0.2)" stroke-width="2"/><line x1="16" y1="6" x2="16" y2="28" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>`,
  shirt_denim: (c) =>
    `<path d="M2 12 L10 6 L16 10 L22 6 L30 12 L28 28 L4 28Z" fill="${c}"/><path d="M10 6 L10 12" stroke="rgba(255,255,255,0.3)" stroke-width="2"/><path d="M22 6 L22 12" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>`,
  shirt_leather: (c) =>
    `<path d="M2 12 L10 6 L16 10 L22 6 L30 12 L28 28 L4 28Z" fill="${c}"/><path d="M8 12 L8 26" stroke="rgba(255,255,255,0.1)" stroke-width="4"/><path d="M24 12 L24 26" stroke="rgba(255,255,255,0.1)" stroke-width="4"/>`,
  shirt_hoodie: (c) =>
    `<path d="M4 10 L10 6 L16 12 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M12 6 Q16 12 20 6" fill="${c}" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>`,
  shirt_neon: (c) =>
    `<path d="M2 10 L10 4 L16 10 L22 4 L30 10 L30 28 L2 28Z" fill="${c}"/><path d="M2 10 L10 4 L16 10 L22 4 L30 10" fill="none" stroke="white" stroke-width="1.5" opacity="0.5"/>`,
  shirt_suit: (c) =>
    `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M16 10 L13 28 M16 10 L19 28" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>`,
  pants_black: (c) =>
    `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/>`,
  pants_ripped: (c) =>
    `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><line x1="8" y1="18" x2="12" y2="24" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><line x1="20" y1="16" x2="24" y2="22" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  pants_cargos: (c) =>
    `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="7" y="17" width="5" height="4" rx="1" fill="rgba(0,0,0,0.25)"/><rect x="20" y="17" width="5" height="4" rx="1" fill="rgba(0,0,0,0.25)"/>`,
  pants_plaid: (c) =>
    `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><line x1="6" y1="10" x2="26" y2="10" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/><line x1="16" y1="4" x2="16" y2="30" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>`,
  pants_leather: (c) =>
    `<rect x="5" y="4" width="22" height="10" rx="2" fill="${c}"/><rect x="5" y="12" width="9" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="9" height="18" rx="3" fill="${c}"/>`,
  pants_track: (c) =>
    `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><line x1="7" y1="8" x2="7" y2="28" stroke="rgba(255,255,255,0.3)" stroke-width="2"/><line x1="25" y1="8" x2="25" y2="28" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>`,
  shoes_sneaker: (c) =>
    `<path d="M2 20 Q2 14 10 14 L26 14 Q30 14 30 18 L30 22 Q30 26 26 26 L6 26 Q2 26 2 22Z" fill="${c}"/><rect x="2" y="18" width="28" height="2" fill="rgba(200,200,200,0.5)"/>`,
  shoes_boots: (c) =>
    `<rect x="6" y="8" width="12" height="18" rx="2" fill="${c}"/><path d="M6 22 Q4 22 2 26 L28 26 Q26 22 18 22Z" fill="${c}"/>`,
  shoes_hightop: (c) =>
    `<rect x="6" y="6" width="12" height="20" rx="2" fill="${c}"/><path d="M6 22 Q4 24 2 26 L28 26 Q26 24 18 22Z" fill="${c}"/><line x1="8" y1="10" x2="16" y2="10" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  shoes_chelsea: (c) =>
    `<path d="M4 18 Q4 8 12 8 L20 8 Q28 8 28 18 L28 26 Q28 28 26 28 L6 28 Q4 28 4 26Z" fill="${c}"/>`,
  shoes_platform: (c) =>
    `<path d="M2 20 Q2 14 10 14 L26 14 Q30 14 30 18 L30 20 Q30 24 26 24 L6 24 Q2 24 2 20Z" fill="${c}"/><rect x="2" y="24" width="28" height="5" rx="1" fill="${c}" opacity="0.7"/>`,
  shoes_slides: (c) =>
    `<path d="M2 22 L30 22 L28 26 L4 26Z" fill="${c}"/><rect x="8" y="16" width="16" height="7" rx="8" fill="${c}" opacity="0.8"/>`,
  acc_guitar: (c) =>
    `<path d="M20 3 Q28 3 28 11 Q28 17 22 19 L16 27 Q12 31 8 27 Q4 23 8 19 L14 13 Q18 7 20 3Z" fill="${c}"/><circle cx="11" cy="23" r="4" fill="${c}" stroke="rgba(0,0,0,0.4)" stroke-width="1.5"/><circle cx="11" cy="23" r="1.5" fill="rgba(255,255,255,0.3)"/><line x1="20" y1="3" x2="26" y2="3" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>`,
  acc_chain: (c) =>
    `<circle cx="8" cy="16" r="3.5" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="16" cy="16" r="3.5" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="24" cy="16" r="3.5" fill="none" stroke="${c}" stroke-width="2.5"/>`,
  acc_shades: (c) =>
    `<rect x="1" y="11" width="12" height="9" rx="4" fill="${c}"/><rect x="19" y="11" width="12" height="9" rx="4" fill="${c}"/><rect x="13" y="14" width="6" height="2" fill="${c}"/><line x1="1" y1="14" x2="-1" y2="12" stroke="${c}" stroke-width="1.5"/><line x1="31" y1="14" x2="33" y2="12" stroke="${c}" stroke-width="1.5"/>`,
  acc_headphones: (c) =>
    `<path d="M6 17 Q6 4 16 4 Q26 4 26 17" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/><rect x="2" y="14" width="8" height="11" rx="4" fill="${c}"/><rect x="22" y="14" width="8" height="11" rx="4" fill="${c}"/>`,
  acc_camera: (c) =>
    `<rect x="4" y="10" width="24" height="18" rx="3" fill="${c}"/><circle cx="16" cy="19" r="6" fill="rgba(0,0,0,0.5)"/><circle cx="16" cy="19" r="4" fill="rgba(100,180,255,0.25)"/><circle cx="16" cy="19" r="2" fill="rgba(0,0,0,0.3)"/><rect x="8" y="6" width="8" height="5" rx="2" fill="${c}"/>`,
  acc_vinyl: (c) =>
    `<circle cx="16" cy="16" r="13" fill="${c}"/><circle cx="16" cy="16" r="9" fill="rgba(0,0,0,0.5)"/><circle cx="16" cy="16" r="4" fill="${c}"/><circle cx="16" cy="16" r="2" fill="rgba(255,255,255,0.4)"/>`,
  acc_baton: (c) =>
    `<rect x="13" y="2" width="6" height="26" rx="3" fill="${c}"/><ellipse cx="16" cy="5" rx="5" ry="3" fill="${c}" opacity="0.5"/>`,
  acc_cape: (c) =>
    `<path d="M8 4 L16 8 L24 4 L26 28 Q16 32 6 28Z" fill="${c}"/><path d="M8 4 L16 8 L24 4" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
};

/** The inside of a 32×32 `<svg>` for item `id` in `color` (a plain dot for an unknown id). */
export function itemIconSvg(id: string, color: string): string {
  const draw = ICONS[id] ?? ((c: string) => `<circle cx="16" cy="16" r="12" fill="${c}"/>`);
  return draw(color);
}
