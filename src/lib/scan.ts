import { parseCheckInCode } from "./check-in-code";
import { cleanHandle, handleProblem } from "./handles";
import { isShowCode } from "./hosting";
import { TICKET_PREFIX } from "./tickets";

// What the Shows search's 📷 button does with a scanned QR code: open one of the app's links
// (a poster's show link, a band's or venue's link), or say what else it is.

export type Scanned =
  | { kind: "path"; path: string }
  | { kind: "link"; text: string }
  | { kind: "ticket" }
  | { kind: "checkIn" }
  | { kind: "other" };

/** `host` is the address the app is on ("bard.website"). */
export function readScan(text: string, host: string): Scanned {
  const t = text.trim();
  if (t.startsWith(TICKET_PREFIX)) return { kind: "ticket" };
  if (parseCheckInCode(t)) return { kind: "checkIn" };
  try {
    const url = new URL(t);
    if (url.host !== host) return { kind: "other" };
    const path = url.pathname.replace(/\/+$/, "") || "/";
    return { kind: "path", path: `${path}${url.search}` };
  } catch {
    // Not a web address: maybe a code or name printed on its own.
  }
  return looksLikeLink(t) ? { kind: "link", text: t } : { kind: "other" };
}

/** Whether typed or scanned text could be a show code or a link name (worth looking up). */
export function looksLikeLink(text: string): boolean {
  const name = cleanHandle(text);
  return isShowCode(name) || handleProblem(name) === null;
}
