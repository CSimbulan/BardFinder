import type { Event } from "../../generated/prisma/client";
import { isOneOff, type LineupDay, parseAccess, type Access } from "../../lib/one-offs";
import { torontoDay } from "../../lib/toronto-time";
import { db } from "../db/client";
import { hitLimit } from "../rate-limit";
import type { Builder } from "./builder";
import { badInput, forbidden, notFound, requireUserId } from "./errors";
import { managesEvent, showTimesText } from "../events/access";
import { tellAudience } from "./events";

// One-off shows (pop-ups and house shows posted from Add Venue): what they say about price, age,
// rain and getting in, the days of a show that runs several, "Going to every day", and the host's
// Rain plan on button. The Add Venue side (the form and approval) is in venues.ts.

/** Rain plan switches per show per day: once is the normal case; a few allows a correction. */
const RAIN_SWITCHES_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60_000;

export type OneOffTypes = ReturnType<typeof addOneOffSchema>;

export function addOneOffSchema(builder: Builder) {
  const AccessRef = builder.objectRef<Access>("Access").implement({
    description:
      "What getting in is like, as the host said: each item yes, no or unsure (null: not said).",
    fields: (t) => ({
      stepFree: t.string({ nullable: true, resolve: (a) => a.stepFree ?? null }),
      washroom: t.string({ nullable: true, resolve: (a) => a.washroom ?? null }),
      seating: t.string({ nullable: true, resolve: (a) => a.seating ?? null }),
      quiet: t.string({ nullable: true, resolve: (a) => a.quiet ?? null }),
      note: t.string({ nullable: true, resolve: (a) => a.note ?? null }),
    }),
  });

  const LineupDayRef = builder.objectRef<LineupDay>("LineupDay").implement({
    description: "Who's playing one day of a one-off show, as the host typed it.",
    fields: (t) => ({ day: t.exposeString("day"), bands: t.exposeString("bands") }),
  });

  const AccessInput = builder.inputType("AccessInput", {
    fields: (t) => ({
      stepFree: t.string(),
      washroom: t.string(),
      seating: t.string(),
      quiet: t.string(),
      note: t.string(),
    }),
  });

  const LineupDayInput = builder.inputType("LineupDayInput", {
    fields: (t) => ({
      day: t.string({ required: true, description: "YYYY-MM-DD" }),
      bands: t.string({ required: true }),
    }),
  });

  type SeriesDay = Pick<Event, "id" | "startsAt" | "status">;
  const SeriesDayRef = builder.objectRef<SeriesDay>("SeriesDay").implement({
    description: "One day of a show that runs several.",
    fields: (t) => ({
      eventId: t.exposeID("id"),
      startsAt: t.expose("startsAt", { type: "DateTime" }),
      day: t.string({ description: "YYYY-MM-DD, Toronto", resolve: (d) => torontoDay(d.startsAt) }),
      cancelled: t.boolean({ resolve: (d) => d.status === "CANCELLED" }),
    }),
  });

  builder.prismaObjectFields("Event", (t) => ({
    pwyc: t.exposeBoolean("pwyc", { description: "Pay what you can." }),
    ageLimit: t.exposeString("ageLimit", {
      nullable: true,
      description: "ALL_AGES or AGE_19; null when not said.",
    }),
    capacity: t.exposeInt("capacity", { nullable: true }),
    rainPlan: t.exposeString("rainPlan", {
      nullable: true,
      description: "Outdoor one-offs: RAIN_OR_SHINE, INDOORS, RESCHEDULED or CANCELLED.",
    }),
    rainNote: t.exposeString("rainNote", { nullable: true }),
    rainPlanOn: t.boolean({
      description: "Whether the host switched the rain plan on.",
      resolve: (e) => e.rainPlanOnAt !== null,
    }),
    access: t.field({ type: AccessRef, nullable: true, resolve: (e) => parseAccess(e.access) }),
    directions: t.string({
      nullable: true,
      description:
        "How to find the way in. House shows: only for people going and whoever runs it.",
      select: (_args, ctx) => ({
        venue: { select: { venueType: true } },
        rsvps: { where: { userId: ctx.userId ?? "" }, select: { userId: true } },
      }),
      resolve: async (e, _args, ctx) => {
        if (!e.directions) return null;
        if (e.venue.venueType !== "house_show") return e.directions;
        if (e.rsvps.length > 0) return e.directions;
        return (await managesEvent(db(), ctx.userId, e)) ? e.directions : null;
      },
    }),
    oneOff: t.boolean({
      description: "A pop-up or house show, posted as a show.",
      select: { venue: { select: { venueType: true } } },
      resolve: (e) => isOneOff(e.venue.venueType),
    }),
    seriesDays: t.field({
      type: [SeriesDayRef],
      description:
        "Every day of a show that runs several, in order (this one included); empty for one night.",
      resolve: async (e) => {
        if (!e.seriesId) return [];
        return db().event.findMany({
          where: { seriesId: e.seriesId, status: { in: ["ACTIVE", "CANCELLED"] } },
          select: { id: true, startsAt: true, status: true },
          orderBy: { startsAt: "asc" },
        });
      },
    }),
  }));

  builder.queryFields((t) => ({
    myHostSpots: t.prismaField({
      type: ["Venue"],
      description:
        'Pop-up and house-show spots the signed-in player ran, newest first, for "Use my last spot".',
      resolve: (query, _root, _args, ctx) => {
        const userId = requireUserId(ctx);
        return db().venue.findMany({
          ...query,
          where: { ownerId: userId, venueType: { in: ["popup", "house_show"] } },
          orderBy: { createdAt: "desc" },
          take: 5,
        });
      },
    }),
  }));

  builder.mutationFields((t) => ({
    setRsvpAllDays: t.field({
      type: "Boolean",
      description:
        "Going to every day of a show that runs several (or none of them). Days already over are left as they are.",
      args: { eventId: t.arg.id({ required: true }), going: t.arg.boolean({ required: true }) },
      resolve: async (_root, { eventId, going }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await db().event.findUnique({
          where: { id: eventId },
          select: { seriesId: true, status: true },
        });
        if (!event || event.status !== "ACTIVE") throw notFound("Show");
        if (!event.seriesId) throw badInput("This show is only on one day");
        const days = await db().event.findMany({
          where: { seriesId: event.seriesId, status: "ACTIVE", startsAt: { gte: new Date() } },
          select: { id: true },
        });
        if (going) {
          await db().rsvp.createMany({
            data: days.map((d) => ({ userId, eventId: d.id })),
            skipDuplicates: true,
          });
        } else {
          await db().rsvp.deleteMany({
            where: { userId, eventId: { in: days.map((d) => d.id) } },
          });
        }
        return going;
      },
    }),

    switchRainPlanOn: t.prismaField({
      type: "Event",
      description:
        "The host says it's raining: the rain plan is on, and everyone going is told. A plan of CANCELLED calls the show off.",
      args: { eventId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { eventId }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await db().event.findUnique({ where: { id: eventId } });
        if (!event) throw notFound("Show");
        if (!(await managesEvent(db(), userId, event))) throw forbidden();
        if (event.status !== "ACTIVE") throw badInput("This show isn't on");
        if (!event.rainPlan || event.rainPlan === "RAIN_OR_SHINE") {
          throw badInput("This show has no rain plan to switch on");
        }
        if (event.rainPlanOnAt) throw badInput("The rain plan is already on");
        if (await hitLimit(`rain-plan:${eventId}`, RAIN_SWITCHES_PER_DAY, DAY_MS)) {
          throw badInput("Try again tomorrow");
        }
        if (event.rainPlan === "CANCELLED") {
          const done = await db().event.update({
            ...query,
            where: { id: eventId },
            data: { status: "CANCELLED", rainPlanOnAt: new Date() },
          });
          await tellAudience(
            event,
            userId,
            "EVENT_CANCELLED",
            `${event.title} is off because of the rain`,
            `The show on ${showTimesText(event)} has been called off.`,
          );
          return done;
        }
        const updated = await db().event.update({
          ...query,
          where: { id: eventId },
          data: { rainPlanOnAt: new Date() },
        });
        const body =
          event.rainPlan === "INDOORS"
            ? `It's moved indoors${event.rainNote ? `: ${event.rainNote}` : "."}`
            : `It's moving to another day${event.rainNote ? `: ${event.rainNote}` : ". The new date is to come."}`;
        await tellAudience(event, userId, "EVENT_CHANGED", `${event.title}: rain plan on`, body);
        return updated;
      },
    }),
  }));

  return { AccessRef, LineupDayRef, AccessInput, LineupDayInput };
}
