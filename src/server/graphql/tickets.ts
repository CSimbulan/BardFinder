import { spotsLeft, ticketFromQr } from "../../lib/tickets";
import { venuePoints } from "../../lib/venues";
import { isOneOff } from "../../lib/one-offs";
import { db } from "../db/client";
import { managesEvent } from "../events/access";
import type { Builder } from "./builder";
import { badInput, forbidden, notFound, requireUserId } from "./errors";
import { recordCheckIn } from "./points";

// Free tickets, the waitlist and Door mode for pop-ups and house shows (rules in
// src/lib/tickets.ts; going and leaving in src/server/tickets.ts).

/** Admits sent in one go from a door that was offline. */
const ADMITS_MAX = 200;

/** A show the signed-in player runs, for Door mode, or an error. */
async function doorFor(userId: string, eventId: string) {
  const event = await db().event.findUnique({
    where: { id: eventId },
    include: { venue: true },
  });
  if (!event) throw notFound("Show");
  if (!(await managesEvent(db(), userId, event))) throw forbidden();
  if (!isOneOff(event.venue.venueType)) throw badInput("Door mode is for pop-ups and house shows");
  return event;
}

export function addTicketSchema(builder: Builder) {
  type Ticket = { code: string; usedAt: Date | null };
  const TicketRef = builder.objectRef<Ticket>("Ticket").implement({
    description: "A free ticket: its secret goes in the QR code the door scans.",
    fields: (t) => ({
      code: t.exposeString("code"),
      usedAt: t.expose("usedAt", { type: "DateTime", nullable: true }),
    }),
  });

  const GuestRef = builder
    .objectRef<{ code: string; name: string; usedAt: Date | null }>("Guest")
    .implement({
      description: "Someone on a show's guest list (for the door).",
      fields: (t) => ({
        code: t.exposeString("code"),
        name: t.exposeString("name"),
        usedAt: t.expose("usedAt", { type: "DateTime", nullable: true }),
      }),
    });

  const AdmitInput = builder.inputType("AdmitInput", {
    fields: (t) => ({
      code: t.string({ required: true, description: "The ticket secret, or the scanned text." }),
      at: t.field({ type: "DateTime", required: true, description: "When the door let them in." }),
    }),
  });

  builder.prismaObjectFields("Event", (t) => ({
    spotsLeft: t.int({
      nullable: true,
      description: "Pop-ups and house shows with a capacity: spots left. Null otherwise.",
      select: { venue: { select: { venueType: true } }, _count: { select: { rsvps: true } } },
      resolve: (e) => (isOneOff(e.venue.venueType) ? spotsLeft(e.capacity, e._count.rsvps) : null),
    }),
    onWaitlist: t.boolean({
      description: "Whether the signed-in player is waiting for a spot.",
      resolve: async (e, _args, ctx) =>
        !!ctx.userId &&
        !!(await db().waitlistEntry.findUnique({
          where: { eventId_userId: { eventId: e.id, userId: ctx.userId } },
        })),
    }),
    waitlistCount: t.int({
      description: "How many are waiting for a spot.",
      resolve: (e) => db().waitlistEntry.count({ where: { eventId: e.id } }),
    }),
    myTicket: t.field({
      type: TicketRef,
      nullable: true,
      description: "The signed-in player's ticket, when they're going to a pop-up or house show.",
      resolve: async (e, _args, ctx) => {
        if (!ctx.userId) return null;
        const rsvp = await db().rsvp.findUnique({
          where: { userId_eventId: { userId: ctx.userId, eventId: e.id } },
          select: { ticketCode: true, usedAt: true },
        });
        return rsvp?.ticketCode ? { code: rsvp.ticketCode, usedAt: rsvp.usedAt } : null;
      },
    }),
  }));

  builder.queryFields((t) => ({
    guestList: t.field({
      type: [GuestRef],
      description:
        "The host's guest list for Door mode: everyone going, with their ticket. The door saves it to work with no signal.",
      args: { eventId: t.arg.id({ required: true }) },
      resolve: async (_root, { eventId }, ctx) => {
        await doorFor(requireUserId(ctx), eventId);
        const rsvps = await db().rsvp.findMany({
          where: { eventId, ticketCode: { not: null } },
          select: {
            ticketCode: true,
            usedAt: true,
            user: { select: { profile: { select: { playerName: true } } } },
          },
        });
        return rsvps.map((r) => ({
          code: r.ticketCode!,
          name: r.user.profile?.playerName ?? "Guest",
          usedAt: r.usedAt,
        }));
      },
    }),
  }));

  builder.mutationFields((t) => ({
    joinWaitlist: t.field({
      type: "Boolean",
      description: "Wait for a spot at a full pop-up or house show (join: true), or stop waiting.",
      args: { eventId: t.arg.id({ required: true }), join: t.arg.boolean({ required: true }) },
      resolve: async (_root, { eventId, join }, ctx) => {
        const userId = requireUserId(ctx);
        if (!join) {
          await db().waitlistEntry.deleteMany({ where: { eventId, userId } });
          return false;
        }
        const event = await db().event.findUnique({
          where: { id: eventId },
          select: {
            status: true,
            startsAt: true,
            capacity: true,
            venue: { select: { venueType: true } },
            _count: { select: { rsvps: true } },
          },
        });
        if (!event || event.status !== "ACTIVE") throw notFound("Show");
        if (event.startsAt < new Date()) throw badInput("This show has started");
        if (!isOneOff(event.venue.venueType) || !event.capacity) {
          throw badInput("This show has no waitlist");
        }
        if (event._count.rsvps < event.capacity) throw badInput("There's a spot: tap Going");
        const going = await db().rsvp.findUnique({
          where: { userId_eventId: { userId, eventId } },
        });
        if (going) throw badInput("You're already going");
        await db().waitlistEntry.upsert({
          where: { eventId_userId: { eventId, userId } },
          create: { eventId, userId },
          update: {},
        });
        return true;
      },
    }),

    admitGuests: t.field({
      type: [GuestRef],
      description:
        "Door mode: send the tickets the door let in (it may have been offline). Each counts as that guest's check-in while the show is on. Returns the guest list as the server has it.",
      args: {
        eventId: t.arg.id({ required: true }),
        admits: t.arg({ type: [AdmitInput], required: true }),
      },
      resolve: async (_root, { eventId, admits }, ctx) => {
        const event = await doorFor(requireUserId(ctx), eventId);
        if (admits.length > ADMITS_MAX) throw badInput("Send fewer at once");
        for (const { code: raw, at } of admits) {
          const code = ticketFromQr(raw) ?? raw;
          const rsvp = await db().rsvp.findUnique({
            where: { ticketCode: code },
            select: { userId: true, eventId: true, usedAt: true },
          });
          if (!rsvp || rsvp.eventId !== eventId || rsvp.usedAt) continue;
          // Never later than now (a phone's clock can be off).
          const usedAt = at > new Date() ? new Date() : at;
          await db().rsvp.update({
            where: { ticketCode: code },
            data: { usedAt },
          });
          // The scan is their check-in too, if the show is on and they haven't already.
          try {
            await recordCheckIn(rsvp.userId, event.venue, "QR", venuePoints(event.venue));
          } catch {
            // Not on yet, already checked in, or no character: the ticket still counts.
          }
        }
        const rsvps = await db().rsvp.findMany({
          where: { eventId, ticketCode: { not: null } },
          select: {
            ticketCode: true,
            usedAt: true,
            user: { select: { profile: { select: { playerName: true } } } },
          },
        });
        return rsvps.map((r) => ({
          code: r.ticketCode!,
          name: r.user.profile?.playerName ?? "Guest",
          usedAt: r.usedAt,
        }));
      },
    }),
  }));
}
