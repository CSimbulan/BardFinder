import { createHash } from "node:crypto";
import { db } from "@/server/db/client";
import { listMapVenues } from "@/server/venues/queries";

// Read from the database on each request (never baked in at build time).
export const dynamic = "force-dynamic";

/**
 * How the list is cached:
 * - Browsers keep a copy but check it every time (`no-cache`). The ETag lets an unchanged list
 *   come back as a tiny 304, so a new or hidden venue shows on the next map visit at little cost.
 * - The CDN (Vercel) keeps a copy for a minute, so the database builds the list at most about
 *   once a minute per region however many people open the map.
 */
const BROWSER_CACHE = "public, no-cache";
const CDN_CACHE = "public, s-maxage=60, stale-while-revalidate=60";

/** Every venue on the map, in one compact list (about 100 KB for Toronto). */
export async function GET(request?: Request) {
  const venues = await listMapVenues(db());
  const body = JSON.stringify({ attribution: "© OpenStreetMap contributors", venues });
  const etag = `"${createHash("sha256").update(body).digest("base64url").slice(0, 27)}"`;
  const headers = { ETag: etag, "Cache-Control": BROWSER_CACHE, "CDN-Cache-Control": CDN_CACHE };

  if (request && matchesEtag(request.headers.get("If-None-Match"), etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, {
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

/** If-None-Match may list several tags, some marked weak (W/"…"), or be `*`. */
function matchesEtag(ifNoneMatch: string | null, etag: string) {
  if (!ifNoneMatch) return false;
  return ifNoneMatch
    .split(",")
    .map((tag) => tag.trim().replace(/^W\//, ""))
    .some((tag) => tag === etag || tag === "*");
}
