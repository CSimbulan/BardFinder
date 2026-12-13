import { timingSafeEqual } from "node:crypto";
import { purgeExpired } from "@/server/admin/deletion";

// The daily clean-up: really deletes venues, shows and band pages an admin deleted 30 or more
// days ago (src/server/admin/deletion.ts). Vercel's scheduler calls it daily (vercel.json) with
// "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET set it does nothing.

export const dynamic = "force-dynamic";

function allowed(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!allowed(request)) return Response.json({ ok: false }, { status: 401, headers });
  const deleted = await purgeExpired();
  return Response.json({ ok: true, deleted }, { headers });
}
