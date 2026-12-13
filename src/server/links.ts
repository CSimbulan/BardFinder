import { isShowCode } from "../lib/hosting";
import { cleanHandle, handleProblem } from "../lib/handles";
import { db } from "./db/client";

// What a short link on the app's address opens: a show code (/k7q3) or a link name (/maya).

export type LinkTarget =
  | { kind: "show"; path: string }
  | { kind: "artist"; path: string }
  | { kind: "venue"; path: string }
  | { kind: "host"; hostId: string; name: string };

export async function findLink(text: string): Promise<LinkTarget | null> {
  const name = cleanHandle(text);
  if (isShowCode(name)) {
    const event = await db().event.findUnique({ where: { showCode: name }, select: { id: true } });
    return event ? { kind: "show", path: `/event/${event.id}` } : null;
  }
  if (handleProblem(name)) return null;
  const handle = await db().handle.findUnique({ where: { name } });
  if (!handle) return null;
  if (handle.artistId) return { kind: "artist", path: `/artists/${handle.artistId}` };
  if (handle.venueId) return { kind: "venue", path: `/venue/${handle.venueId}` };
  if (handle.hostId) {
    // A deleted account's link is gone too (it's kept 30 days only in case they come back).
    const host = await db().user.findUnique({
      where: { id: handle.hostId },
      select: { deleteAfter: true },
    });
    return host && !host.deleteAfter ? { kind: "host", hostId: handle.hostId, name } : null;
  }
  return null;
}

/** The path a link opens in the app (a host's link opens their page on the same address). */
export const linkPath = (target: LinkTarget, text: string) =>
  target.kind === "host" ? `/${cleanHandle(text)}` : target.path;
