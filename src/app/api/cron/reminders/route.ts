import { timingSafeEqual } from "node:crypto";
import { sendShowReminders } from "@/server/reminders";

// The morning reminder job for pop-ups and house shows (src/server/reminders.ts). Vercel's
// scheduler calls it daily (vercel.json) with "Authorization: Bearer <CRON_SECRET>". Without
// CRON_SECRET set it does nothing, so nobody else can set it off.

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
  const sent = await sendShowReminders();
  return Response.json({ ok: true, sent }, { headers });
}
