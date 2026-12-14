// Short labels for names shown in a small space (map pin tags, the storefront sign).

const ELLIPSIS = "…";
// Where a name may be cut: before or after a space, or after a dash or slash.
const BREAK_AFTER = new Set(["-", "–", "—", "/"]);
// Left hanging at the end of a cut name ("BREAKWALL BBQ &", "TENJIM YOKOCHO:").
const TRAILING = /[\s\-–—/&+,;:·|.]+$/u;

function isBoundary(chars: string[], at: number) {
  return chars[at] === " " || chars[at - 1] === " " || BREAK_AFTER.has(chars[at - 1] ?? "");
}

/**
 * `text` in at most `max` characters, counted by code point so emoji and accented letters are
 * never split. A name that fits is returned whole; a longer one is cut at the last word break
 * that keeps at least half the room (else mid-word) and ends in "…", e.g. "THE CAMERON…".
 */
export function fitLabel(text: string, max: number): string {
  const clean = text.normalize("NFC").trim().replace(/\s+/g, " ");
  const chars = Array.from(clean);
  if (chars.length <= max) return clean;
  const room = Math.max(max - 1, 0);
  let cut = room;
  while (cut > 0 && !isBoundary(chars, cut)) cut--;
  if (cut < Math.ceil(room / 2)) cut = room;
  let kept = chars.slice(0, cut).join("").replace(TRAILING, "");
  if (!kept) kept = chars.slice(0, room).join("");
  return kept + ELLIPSIS;
}
