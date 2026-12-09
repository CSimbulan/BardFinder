import { db } from "@/server/db/client";
import { listMapVenues } from "@/server/venues/queries";

// Read from the database on each request (never baked in at build time).
export const dynamic = "force-dynamic";

/**
 * Every venue on the map, in one compact list (about 100 KB for Toronto). Venue details are
 * public (OpenStreetMap plus the hand-picked list), so the CDN may keep a copy for an hour and
 * serve it for a day while refreshing: a venue an admin hides can take an hour to disappear.
 */
export async function GET() {
  const venues = await listMapVenues(db());
  return Response.json(
    { attribution: "© OpenStreetMap contributors", venues },
    {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
