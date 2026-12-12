import { addDays, torontoDay } from "../lib/toronto-time";
import { showTime } from "../lib/events";
import { db } from "./db/client";
import { notify } from "./notify";
import { torontoDayRange } from "./venues/queries";

// Friendly reminders for pop-ups and house shows, sent once a day (in the morning) by the
// scheduled job (src/app/api/cron/reminders). Each one goes once (ShowReminder rows), and a guest
// gets at most one a day: a show today wins over one tomorrow.
//
// - Guests: the day before ("Tomorrow: …") and on the day ("Tonight: …").
// - The host, on the day: how many are going and waiting, and to open Door mode once with signal
//   so the guest list is on their phone (by email too).

export type ReminderKind = "DAY_BEFORE" | "SHOW_DAY" | "GUEST_LIST";

const ONE_OFF = { venueType: { in: ["popup", "house_show"] } };

type Show = {
  id: string;
  title: string;
  startsAt: Date;
  createdById: string | null;
  venue: { venueType: string };
  rsvps: { userId: string }[];
  _count: { waitlist: number };
};

const showsOn = (day: string) =>
  db().event.findMany({
    where: { status: "ACTIVE", startsAt: torontoDayRange(day), venue: ONE_OFF },
    select: {
      id: true,
      title: true,
      startsAt: true,
      createdById: true,
      venue: { select: { venueType: true } },
      rsvps: { select: { userId: true } },
      _count: { select: { waitlist: true } },
    },
    orderBy: { startsAt: "asc" },
  });

/** Records the reminder for each of `userIds`; returns those it hadn't gone to before. */
async function firstTime(eventId: string, userIds: string[], kind: ReminderKind) {
  if (!userIds.length) return [];
  const before = await db().showReminder.findMany({
    where: { eventId, kind, userId: { in: userIds } },
    select: { userId: true },
  });
  const fresh = userIds.filter((u) => !before.some((b) => b.userId === u));
  await db().showReminder.createMany({
    data: fresh.map((userId) => ({ eventId, userId, kind })),
    skipDuplicates: true,
  });
  return fresh;
}

const addressNote = (show: Show) =>
  show.venue.venueType === "house_show" ? " The address is on the show page." : "";

/** Sends today's reminders. Returns how many notices went out, by kind. */
export async function sendShowReminders(now = new Date()): Promise<Record<ReminderKind, number>> {
  const today = torontoDay(now);
  const sent: Record<ReminderKind, number> = { DAY_BEFORE: 0, SHOW_DAY: 0, GUEST_LIST: 0 };
  // Guests already reminded today (an earlier run, or a show today they're going to).
  const earlier = await db().showReminder.findMany({
    where: { kind: { in: ["DAY_BEFORE", "SHOW_DAY"] }, sentAt: torontoDayRange(today) },
    select: { userId: true },
  });
  const remindedToday = new Set(earlier.map((r) => r.userId));

  for (const show of await showsOn(today)) {
    if (show.startsAt < now) continue;
    const guests = show.rsvps.map((r) => r.userId);
    // Going tonight: tonight's show is the one to hear about, not tomorrow's.
    guests.forEach((u) => remindedToday.add(u));
    const fresh = await firstTime(show.id, guests, "SHOW_DAY");
    await notify(fresh, {
      kind: "SHOW_REMINDER",
      title: `Tonight: ${show.title}`,
      body: `It starts at ${showTime(show.startsAt)}. Your ticket is on the show page, and works with no signal.${addressNote(show)}`,
      link: `/event/${show.id}`,
    });
    sent.SHOW_DAY += fresh.length;

    if (show.createdById) {
      const host = await firstTime(show.id, [show.createdById], "GUEST_LIST");
      const going = show.rsvps.length;
      const waiting = show._count.waitlist;
      await notify(
        host,
        {
          kind: "SHOW_REMINDER",
          title: `Show day: ${going} going to ${show.title}`,
          body: `${going} going${waiting ? `, ${waiting} on the waitlist` : ""}. Open Door mode once while you have signal, so the guest list is saved on your phone for the door.`,
          link: `/event/${show.id}/door`,
        },
        { email: true },
      );
      sent.GUEST_LIST += host.length;
    }
  }

  for (const show of await showsOn(addDays(today, 1))) {
    const guests = show.rsvps.map((r) => r.userId).filter((u) => !remindedToday.has(u));
    const fresh = await firstTime(show.id, guests, "DAY_BEFORE");
    fresh.forEach((u) => remindedToday.add(u));
    await notify(fresh, {
      kind: "SHOW_REMINDER",
      title: `Tomorrow: ${show.title}`,
      body: `It starts at ${showTime(show.startsAt)}. Can't make it? Tap Going again to give your spot to someone on the waitlist.${addressNote(show)}`,
      link: `/event/${show.id}`,
    });
    sent.DAY_BEFORE += fresh.length;
  }
  return sent;
}
