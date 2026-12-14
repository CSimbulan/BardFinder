import { addDays, torontoDay } from "../../lib/toronto-time";
import { setFits } from "../../lib/artists";
import { ADMISSIONS, eventInputSchema, EVENTS_PER_DAY } from "../../lib/events";
import { bandsSchema, isOneOff, ONE_OFF_HOST_ONLY } from "../../lib/one-offs";
import type { Event, Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { lockProfile } from "../db/locks";
import {
  decidesForVenue,
  managesEvent,
  showAudience,
  showRequestsFor,
  showTimesText,
  syncHeadliner,
  venueDeciders,
} from "../events/access";
import { emailNotice, notify } from "../notify";
import { joinShow, leaveShow } from "../tickets";
import { announcedFollowerIds, announceShow } from "../follows";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import type { Builder } from "./builder";
import { badInput, forbidden, notFound, parse, requireUserId } from "./errors";

// Shows: the lists Discover, the Calendar, venue and artist pages and My Events read, RSVPs, and
// the events players create. Every rule is checked here; the browser only asks.

/** Shows anyone can see in lists: on, at a visible venue. */
export const LISTED_EVENT: Prisma.EventWhereInput = { status: "ACTIVE", venue: VISIBLE_VENUE };

/** How far ahead Discover looks, and the most shows it loads. */
const DISCOVER_DAYS = 60;
const DISCOVER_MAX = 500;

/** The start of today in Toronto: shows from then on are "upcoming" (tonight's included). */
const startOfToday = () => torontoDayRange().gte;

const isAdmin = async (userId: string | null) =>
  userId !== null &&
  (await db().user.findUnique({ where: { id: userId }, select: { role: true } }))?.role === "ADMIN";

export type ArtistLinks = Partial<
  Record<"spotify" | "instagram" | "website" | "bandcamp" | "soundcloud" | "appleMusic", string>
>;

/** The links JSON as the API's ArtistLinks: only http(s) links (and Instagram handles). */
export function parseLinks(value: Prisma.JsonValue): ArtistLinks {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const links: ArtistLinks = {};
  for (const key of [
    "spotify",
    "instagram",
    "website",
    "bandcamp",
    "soundcloud",
    "appleMusic",
  ] as const) {
    const url = (value as Record<string, unknown>)[key];
    if (typeof url !== "string") continue;
    if (/^https?:\/\//i.test(url)) links[key] = url;
    // Instagram is often saved as "@handle".
    else if (key === "instagram" && /^@?[\w.]{1,30}$/.test(url)) {
      links[key] = `https://www.instagram.com/${url.replace(/^@/, "")}`;
    }
  }
  return links;
}

/** Adds events and RSVPs to the schema being built. */
/** Tells people going and the bands playing, by inbox and email. */
export async function tellAudience(
  event: Event,
  userId: string,
  kind: "EVENT_CHANGED" | "EVENT_CANCELLED" | "EVENT_ON_HOLD",
  title: string,
  body: string,
) {
  const ids = await showAudience(db(), event.id, userId);
  await notify(ids, { kind, title, body, link: `/event/${event.id}` }, { email: true });
  if (kind !== "EVENT_ON_HOLD") {
    // Followers of its bands who were told about it: in their Inbox only, not by email.
    const followers = (await announcedFollowerIds(db(), event.id)).filter(
      (id) => id !== userId && !ids.includes(id),
    );
    await notify(followers, {
      kind: "FOLLOWED_BAND",
      title,
      body: `A show by a band you follow. ${body}`,
      link: `/event/${event.id}`,
    });
  }
}

export function addEventSchema(builder: Builder) {
  const EventStatus = builder.enumType("EventStatus", {
    description: "Whether a show is on.",
    values: {
      ACTIVE: { description: "On, and listed." },
      CANCELLED: { description: "Called off by whoever created it. Still shown to people going." },
      HIDDEN: { description: "Taken down by an admin." },
      PENDING: {
        description:
          "Waiting for the venue to say yes: whoever runs it, or an admin when nobody does.",
      },
      DECLINED: { description: "The venue said no. Picking another venue asks again." },
      REMOVED: { description: "An imported show its source stopped listing." },
      DRAFT: {
        description:
          "Taken off the listings by whoever runs it, to change. People going see it on hold.",
      },
    } as const,
  });

  const Admission = builder.enumType("Admission", {
    values: Object.fromEntries(ADMISSIONS.map((a) => [a, { value: a }])) as Record<
      (typeof ADMISSIONS)[number],
      { value: (typeof ADMISSIONS)[number] }
    >,
  });

  const EventSource = builder.enumType("EventSource", {
    values: {
      USER: { description: "Created by a player." },
      TICKETMASTER: { description: "Imported from Ticketmaster." },
      SAMPLE: { description: "Made up, for local development." },
    } as const,
  });

  const ArtistLinksRef = builder.objectRef<ArtistLinks>("ArtistLinks").implement({
    description: "The artist's pages elsewhere. Each is a full URL, or null.",
    fields: (t) => ({
      spotify: t.string({ nullable: true, resolve: (l) => l.spotify ?? null }),
      appleMusic: t.string({ nullable: true, resolve: (l) => l.appleMusic ?? null }),
      bandcamp: t.string({ nullable: true, resolve: (l) => l.bandcamp ?? null }),
      soundcloud: t.string({ nullable: true, resolve: (l) => l.soundcloud ?? null }),
      instagram: t.string({ nullable: true, resolve: (l) => l.instagram ?? null }),
      website: t.string({ nullable: true, resolve: (l) => l.website ?? null }),
    }),
  });

  builder.prismaObjectFields("Event", (t) => ({
    description: t.exposeString("description", { nullable: true }),
    bands: t.exposeStringList("bands", {
      description:
        "Who plays, as the host typed them, in order. The poster lists the confirmed lineup first, then these.",
    }),
    doorsAt: t.expose("doorsAt", { type: "DateTime", nullable: true }),
    endsAt: t.expose("endsAt", { type: "DateTime", nullable: true }),
    priceMinCents: t.exposeInt("priceMinCents", {
      nullable: true,
      description: "Cheapest ticket in cents: 0 is free, null is unknown.",
    }),
    priceMaxCents: t.exposeInt("priceMaxCents", { nullable: true }),
    ticketUrl: t.exposeString("ticketUrl", { nullable: true }),
    imageUrl: t.exposeString("imageUrl", { nullable: true }),
    isFeatured: t.exposeBoolean("isFeatured"),
    status: t.expose("status", { type: EventStatus }),
    source: t.expose("source", { type: EventSource }),
    links: t.field({ type: ArtistLinksRef, resolve: (event) => parseLinks(event.links) }),
    venue: t.relation("venue"),
    goingCount: t.relationCount("rsvps", { description: "How many players are going." }),
    isGoing: t.boolean({
      description: "Whether the signed-in player is going.",
      select: (_args, ctx) => ({
        rsvps: { where: { userId: ctx.userId ?? "" }, select: { userId: true } },
      }),
      resolve: (event) => event.rsvps.length > 0,
    }),
    isMine: t.boolean({
      description: "Whether the signed-in player created it.",
      resolve: (event, _args, ctx) => ctx.userId !== null && event.createdById === ctx.userId,
    }),
    canDecide: t.boolean({
      description:
        "Whether the signed-in player can say yes or no to this waiting show: whoever runs the venue, or an admin.",
      resolve: async (event, _args, ctx) =>
        event.status === "PENDING" &&
        ctx.userId !== null &&
        (await decidesForVenue(db(), ctx.userId, event.venueId)),
    }),
    canEdit: t.boolean({
      description:
        "Whether the signed-in player can edit, cancel or unpublish it: its creator, whoever runs the venue, or an admin.",
      resolve: async (event, _args, ctx) =>
        changeable(event) && (await managesEvent(db(), ctx.userId, event)),
    }),
  }));

  builder.prismaObjectFields("Venue", (t) => ({
    upcomingEvents: t.relation("events", {
      description: "Shows here from today on, earliest first (at most 60).",
      // A function, so "today" is worked out per request.
      query: () => ({
        where: { status: "ACTIVE", startsAt: { gte: startOfToday() } },
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        take: 60,
      }),
    }),
  }));

  const EventInput = builder.inputType("EventInput", {
    description:
      "An event's details. Date and times are Toronto's; an end time before the start means after midnight.",
    fields: (t) => ({
      venueId: t.id({ required: true }),
      title: t.string({ required: true }),
      date: t.string({ required: true, description: "YYYY-MM-DD" }),
      startTime: t.string({ required: true, description: "HH:MM, 24-hour" }),
      doorsTime: t.string({ description: "HH:MM, 24-hour" }),
      endTime: t.string({ required: true, description: "HH:MM, 24-hour" }),
      genre: t.string({ required: true }),
      admission: t.field({ type: Admission, required: true }),
      price: t.float({ required: true, description: "In dollars; ignored for free shows." }),
      ticketUrl: t.string(),
      description: t.string(),
      bands: t.stringList({
        description: "Who plays, one band each, in order. Left out: the list stays as it is.",
      }),
    }),
  });

  builder.queryFields((t) => ({
    upcomingEvents: t.prismaField({
      type: ["Event"],
      description: `Shows from today on (the next ${DISCOVER_DAYS} days), earliest first.`,
      resolve: (query) => {
        const from = startOfToday();
        return db().event.findMany({
          ...query,
          where: {
            ...LISTED_EVENT,
            startsAt: { gte: from, lt: torontoDayRange(addDays(torontoDay(), DISCOVER_DAYS)).lt },
          },
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
          take: DISCOVER_MAX,
        });
      },
    }),
    eventsBetween: t.prismaField({
      type: ["Event"],
      description: "Shows on Toronto days `from` to `to` (both included, at most 42 days).",
      args: {
        from: t.arg.string({ required: true, description: "YYYY-MM-DD" }),
        to: t.arg.string({ required: true, description: "YYYY-MM-DD" }),
      },
      resolve: (query, _root, { from, to }) => {
        const day = /^\d{4}-\d{2}-\d{2}$/;
        if (!day.test(from) || !day.test(to) || to < from || to > addDays(from, 41)) {
          throw badInput("Ask for at most 42 days, as YYYY-MM-DD");
        }
        return db().event.findMany({
          ...query,
          where: {
            ...LISTED_EVENT,
            startsAt: { gte: torontoDayRange(from).gte, lt: torontoDayRange(to).lt },
          },
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
          take: DISCOVER_MAX,
        });
      },
    }),
    artistEvents: t.prismaField({
      type: ["Event"],
      description: "An artist's shows (by name, any case), past and upcoming, earliest first.",
      args: { name: t.arg.string({ required: true }) },
      resolve: (query, _root, { name }) =>
        db().event.findMany({
          ...query,
          where: { ...LISTED_EVENT, artistName: { equals: name.trim(), mode: "insensitive" } },
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
          take: 100,
        }),
    }),
    event: t.prismaField({
      type: "Event",
      nullable: true,
      description:
        "One show. Cancelled shows are included; on-hold ones for people going; hidden or waiting ones only for whoever runs them (and admins).",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const event = await db().event.findUnique({ ...query, where: { id } });
        if (!event) return null;
        if (await managesEvent(db(), ctx.userId, event)) return event;
        const shown = event.status === "ACTIVE" || event.status === "CANCELLED";
        const onHoldForYou =
          event.status === "DRAFT" &&
          ctx.userId !== null &&
          (await db().rsvp.count({ where: { eventId: id, userId: ctx.userId } })) > 0;
        if (shown || onHoldForYou) {
          const venue = { id: event.venueId, ...VISIBLE_VENUE };
          if ((await db().venue.count({ where: venue })) > 0) return event;
        }
        return null;
      },
    }),
    myRsvpEvents: t.prismaField({
      type: ["Event"],
      description:
        "Shows the signed-in player is going to (cancelled and on-hold ones too), earliest first.",
      resolve: (query, _root, _args, ctx) =>
        db().event.findMany({
          ...query,
          where: {
            rsvps: { some: { userId: requireUserId(ctx) } },
            status: { in: ["ACTIVE", "CANCELLED", "DRAFT"] },
          },
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
          take: 200,
        }),
    }),
    myCreatedEvents: t.prismaField({
      type: ["Event"],
      description: "Events the signed-in player created, any status, latest date first.",
      resolve: (query, _root, _args, ctx) =>
        db().event.findMany({
          ...query,
          where: { createdById: requireUserId(ctx) },
          orderBy: [{ startsAt: "desc" }, { id: "asc" }],
          take: 200,
        }),
    }),
    showRequests: t.prismaField({
      type: ["Event"],
      description:
        "Shows waiting for the signed-in player's yes or no: at venues they run, and for admins at venues nobody runs. Soonest first.",
      resolve: async (query, _root, _args, ctx) => {
        const userId = requireUserId(ctx);
        return db().event.findMany({
          ...query,
          where: showRequestsFor(userId, await isAdmin(userId)),
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
          take: 100,
        });
      },
    }),
    adminHiddenEvents: t.prismaField({
      type: ["Event"],
      description: "Admins: shows taken down, latest date first (at most 100).",
      resolve: async (query, _root, _args, ctx) => {
        if (!(await isAdmin(requireUserId(ctx)))) throw forbidden("Only admins can see this");
        return db().event.findMany({
          ...query,
          where: { status: "HIDDEN" },
          orderBy: [{ startsAt: "desc" }, { id: "asc" }],
          take: 100,
        });
      },
    }),
  }));

  /** The visible venue, or a BAD_USER_INPUT error. */
  async function requireVenue(venueId: string) {
    const venue = await db().venue.findFirst({
      where: { id: venueId, ...VISIBLE_VENUE },
      select: { id: true, venueType: true },
    });
    if (!venue) throw badInput("Pick a venue from the list");
    return venue;
  }

  /**
   * Whether a venue is a pop-up or house show. A one-off is one event: its shows are the days
   * its host posted from Add Venue, so no show is made, moved or said yes to there otherwise.
   */
  async function atOneOff(venueId: string) {
    const venue = await db().venue.findUnique({
      where: { id: venueId },
      select: { venueType: true },
    });
    return isOneOff(venue?.venueType);
  }

  /** Whether a show can still be changed: player-made, not called off or taken down, not over. */
  function changeable(event: Event) {
    return (
      event.source === "USER" &&
      ["ACTIVE", "PENDING", "DECLINED", "DRAFT"].includes(event.status) &&
      event.startsAt >= startOfToday()
    );
  }

  /** A show the signed-in player runs (see managesEvent) that can still change, or an error. */
  async function manageableEvent(userId: string, id: string) {
    const event = await db().event.findUnique({ where: { id } });
    if (!event || !(await managesEvent(db(), userId, event))) throw notFound("Event");
    if (event.source !== "USER") throw badInput("Imported shows can't be changed here");
    if (event.status === "CANCELLED") throw badInput("This show was cancelled");
    if (event.status === "HIDDEN") throw badInput("An admin took this show down");
    if (event.startsAt < startOfToday()) throw badInput("This show has already happened");
    return event;
  }

  /**
   * Emails the venue (its owner, or the admins) that a show wants to go on there. The request
   * itself waits in their Inbox (showRequests), so it isn't a notice too.
   */
  async function askVenue(event: Event, userId: string) {
    const [deciders, venue, me] = await Promise.all([
      venueDeciders(db(), event.venueId),
      db().venue.findUniqueOrThrow({ where: { id: event.venueId }, select: { name: true } }),
      db().profile.findUnique({ where: { userId }, select: { playerName: true } }),
    ]);
    const who = me?.playerName || "A player";
    void emailNotice(
      deciders.filter((id) => id !== userId),
      {
        kind: "SHOW_REQUEST",
        title: `${who} wants to put on a show at ${venue.name}`,
        body: `${event.title} · ${showTimesText(event)}. Say yes or no in your Inbox.`,
        link: "/inbox",
      },
    );
  }

  /**
   * Where a show stands once it's at a venue: on if that venue said yes (or the player decides for
   * it), otherwise waiting for it, with a request sent.
   */
  async function placeShow(event: Event, userId: string) {
    if (event.approvedVenueId === event.venueId) {
      return event.status === "PENDING" || event.status === "DECLINED" ? "ACTIVE" : event.status;
    }
    if (await atOneOff(event.venueId)) throw badInput(ONE_OFF_HOST_ONLY);
    if (await decidesForVenue(db(), userId, event.venueId)) {
      await db().event.update({
        where: { id: event.id },
        data: { approvedVenueId: event.venueId },
      });
      return event.status === "PENDING" || event.status === "DECLINED" ? "ACTIVE" : event.status;
    }
    await askVenue(event, userId);
    return "PENDING" as const;
  }

  builder.mutationFields((t) => ({
    setRsvp: t.prismaField({
      type: "Event",
      description: "Say you're going to a show (going: true), or not any more (false).",
      args: {
        eventId: t.arg.id({ required: true }),
        going: t.arg.boolean({ required: true }),
      },
      resolve: async (query, _root, { eventId, going }, ctx) => {
        const userId = requireUserId(ctx);
        if (going) {
          const event = await db().event.findFirst({
            where: { id: eventId, ...LISTED_EVENT },
            select: { startsAt: true },
          });
          if (!event) throw notFound("Event");
          if (event.startsAt < startOfToday()) throw badInput("This show has already happened");
          if ((await joinShow(userId, eventId)) === "full") {
            throw badInput("It's full. Join the waitlist to get the next spot.");
          }
        } else {
          await leaveShow(userId, eventId);
        }
        const event = await db().event.findUnique({ ...query, where: { id: eventId } });
        if (!event) throw notFound("Event");
        return event;
      },
    }),

    createEvent: t.prismaField({
      type: "Event",
      description: `Create a show. Needs a confirmed email; at most ${EVENTS_PER_DAY} a day. It waits for the venue to say yes (whoever runs it, or an admin when nobody does), unless the player runs the venue or is an admin.`,
      args: { input: t.arg({ type: EventInput, required: true }) },
      resolve: async (query, _root, { input }, ctx) => {
        const userId = requireUserId(ctx);
        const user = await db().user.findUnique({
          where: { id: userId },
          select: { emailVerifiedAt: true },
        });
        if (!user) throw notFound("Account");
        if (!user.emailVerifiedAt) throw badInput("Confirm your email to create events");

        const today = torontoDay();
        const details = parse(eventInputSchema(today), input);
        const venue = await requireVenue(details.venueId);
        if (isOneOff(venue.venueType)) throw badInput(ONE_OFF_HOST_ONLY);

        const decides = await decidesForVenue(db(), userId, details.venueId);
        const created = await db().$transaction(async (tx) => {
          // One at a time per player, so parallel requests can't get past the daily limit.
          if (!(await lockProfile(tx, userId))?.characterCreated) {
            throw badInput("Make your character first");
          }
          const createdToday = await tx.event.count({
            where: { createdById: userId, createdAt: torontoDayRange(today) },
          });
          if (createdToday >= EVENTS_PER_DAY) {
            throw badInput(`You can create ${EVENTS_PER_DAY} events a day. Try again tomorrow.`);
          }
          return tx.event.create({
            ...query,
            data: {
              source: "USER",
              status: decides ? "ACTIVE" : "PENDING",
              approvedVenueId: decides ? details.venueId : null,
              createdById: userId,
              venueId: details.venueId,
              title: details.title,
              // The headliner once bands are on the lineup (see syncHeadliner); the title until then.
              artistName: details.title,
              description: details.description,
              startsAt: details.startsAt,
              doorsAt: details.doorsAt,
              endsAt: details.endsAt,
              genres: details.genres,
              priceMinCents: details.priceCents,
              priceMaxCents: details.priceCents,
              ticketUrl: details.ticketUrl,
            },
          });
        });
        if (!decides) await askVenue(created, userId);
        else await announceShow(db(), created.id);
        return created;
      },
    }),

    updateEvent: t.prismaField({
      type: "Event",
      description:
        "Change a show you run (until the day it happens). If the time or place changes, people going and the bands playing are told.",
      args: {
        id: t.arg.id({ required: true }),
        input: t.arg({ type: EventInput, required: true }),
      },
      resolve: async (query, _root, { id, input }, ctx) => {
        const userId = requireUserId(ctx);
        const before = await manageableEvent(userId, id);
        const details = parse(eventInputSchema(torontoDay()), input);
        const bands = input.bands ? parse(bandsSchema, input.bands) : undefined;
        const venue = await requireVenue(details.venueId);
        // A one-off's show stays at its spot, at the one-off's price (the form shows it, read-only).
        const oneOff = await atOneOff(before.venueId);
        if (oneOff && details.venueId !== before.venueId) {
          throw badInput("A pop-up or house show stays where it was posted");
        }
        if (!oneOff && isOneOff(venue.venueType)) throw badInput(ONE_OFF_HOST_ONLY);
        const same = (a: Date | null, b: Date | null) =>
          (a?.getTime() ?? null) === (b?.getTime() ?? null);
        const timesChanged =
          !same(before.startsAt, details.startsAt) ||
          !same(before.doorsAt, details.doorsAt) ||
          !same(before.endsAt, details.endsAt);
        // Sets that no longer fit inside the show are cleared for the organiser to set again.
        if (timesChanged) {
          const sets = await db().lineupSlot.findMany({
            where: { eventId: id, setStartsAt: { not: null } },
            select: { id: true, setStartsAt: true, setMinutes: true },
          });
          const outside = sets.filter((s) => !setFits(details, s.setStartsAt!, s.setMinutes));
          if (outside.length) {
            await db().lineupSlot.updateMany({
              where: { id: { in: outside.map((s) => s.id) } },
              data: { setStartsAt: null },
            });
            // The lineup page then offers to send the bands their new (empty) set times.
            await db().event.update({ where: { id }, data: { lineupChangedAt: new Date() } });
          }
        }
        const after = await db().event.update({
          ...query,
          where: { id },
          data: {
            venueId: details.venueId,
            title: details.title,
            description: details.description,
            startsAt: details.startsAt,
            doorsAt: details.doorsAt,
            endsAt: details.endsAt,
            genres: details.genres,
            ...(oneOff
              ? {}
              : {
                  priceMinCents: details.priceCents,
                  priceMaxCents: details.priceCents,
                  ticketUrl: details.ticketUrl,
                }),
            bands,
          },
        });
        const moved = before.venueId !== details.venueId;
        // A show moved to a venue that hasn't said yes asks it (drafts ask when they're published).
        if (after.status !== "DRAFT" && after.approvedVenueId !== after.venueId) {
          const status = await placeShow(after, userId);
          if (status !== after.status) {
            await db().event.update({ where: { id }, data: { status } });
          }
        }
        await syncHeadliner(db(), id);
        await announceShow(db(), id);
        if ((timesChanged || moved) && after.status !== "DRAFT") {
          const venue = await db().venue.findUniqueOrThrow({
            where: { id: after.venueId },
            select: { name: true },
          });
          await tellAudience(
            after,
            userId,
            "EVENT_CHANGED",
            `${after.title} has changed`,
            `Now ${showTimesText(after)} at ${venue.name}.`,
          );
        }
        return db().event.findUniqueOrThrow({ ...query, where: { id } });
      },
    }),

    setShowBands: t.prismaField({
      type: "Event",
      description:
        "Change who plays a show you run (until the day it happens): one band each, in order. The poster lists them.",
      args: {
        eventId: t.arg.id({ required: true }),
        bands: t.arg.stringList({ required: true }),
      },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        await manageableEvent(userId, args.eventId);
        const bands = parse(bandsSchema, args.bands);
        await db().event.update({ where: { id: args.eventId }, data: { bands } });
        await syncHeadliner(db(), args.eventId);
        return db().event.findUniqueOrThrow({ ...query, where: { id: args.eventId } });
      },
    }),

    cancelEvent: t.prismaField({
      type: "Event",
      description:
        "Call off a show you run. People going see it's cancelled, and they and the bands are told (with the reason, if given).",
      args: {
        id: t.arg.id({ required: true }),
        reason: t.arg.string({ description: "Why, in a few words; shown in the notice." }),
      },
      resolve: async (query, _root, { id, reason }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await manageableEvent(userId, id);
        const done = await db().event.update({
          ...query,
          where: { id },
          data: { status: "CANCELLED" },
        });
        await tellAudience(
          event,
          userId,
          "EVENT_CANCELLED",
          `${event.title} is cancelled`,
          `The show on ${showTimesText(event)} has been called off.${
            reason?.trim() ? ` "${reason.trim().slice(0, 200)}"` : ""
          }`,
        );
        return done;
      },
    }),

    unpublishEvent: t.prismaField({
      type: "Event",
      description:
        "Take a show you run off the listings to change it (it stays editable). People going see it on hold.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await manageableEvent(userId, id);
        if (event.status === "DRAFT") throw badInput("This show is already unpublished");
        const done = await db().event.update({
          ...query,
          where: { id },
          data: { status: "DRAFT" },
        });
        await tellAudience(
          event,
          userId,
          "EVENT_ON_HOLD",
          `${event.title} is on hold`,
          "The organiser took it off the listings for now. We'll tell you when it's back.",
        );
        return done;
      },
    }),

    publishEvent: t.prismaField({
      type: "Event",
      description: "Put an unpublished show back on the listings. People going are told.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await manageableEvent(userId, id);
        if (event.status !== "DRAFT") throw badInput("This show is already published");
        const status = await placeShow({ ...event, status: "PENDING" }, userId);
        const done = await db().event.update({ ...query, where: { id }, data: { status } });
        if (status === "ACTIVE") {
          await tellAudience(
            event,
            userId,
            "EVENT_CHANGED",
            `${event.title} is back on`,
            `It's on ${showTimesText(event)}.`,
          );
          await announceShow(db(), id);
        }
        return done;
      },
    }),

    respondToShowRequest: t.prismaField({
      type: "Event",
      description:
        "Say yes or no to a show waiting for your venue (or, for admins, a venue nobody runs). Its creator is told.",
      args: { id: t.arg.id({ required: true }), accept: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { id, accept }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await db().event.findUnique({
          where: { id },
          include: { venue: { select: { name: true } } },
        });
        if (!event || !(await decidesForVenue(db(), userId, event.venueId))) {
          throw notFound("Request");
        }
        if (event.status !== "PENDING") throw badInput("This show isn't waiting for an answer");
        if (accept && (await atOneOff(event.venueId))) throw badInput(ONE_OFF_HOST_ONLY);
        const answered = await db().event.updateMany({
          where: { id, status: "PENDING", venueId: event.venueId },
          data: accept
            ? { status: "ACTIVE", approvedVenueId: event.venueId }
            : { status: "DECLINED" },
        });
        if (answered.count !== 1) throw badInput("This show isn't waiting for an answer");
        if (accept) await announceShow(db(), id);
        if (event.createdById && event.createdById !== userId) {
          await notify(
            [event.createdById],
            accept
              ? {
                  kind: "SHOW_ACCEPTED",
                  title: `${event.venue.name} said yes to ${event.title}`,
                  body: `Your show is on BardFinder now: ${showTimesText(event)}.`,
                  link: `/event/${id}`,
                }
              : {
                  kind: "SHOW_DECLINED",
                  title: `${event.venue.name} said no to ${event.title}`,
                  body: "Pick another venue on the show's Edit page to ask there instead.",
                  link: `/event/${id}`,
                },
            { email: true },
          );
        }
        return db().event.findUniqueOrThrow({ ...query, where: { id } });
      },
    }),

    hideEvent: t.prismaField({
      type: "Event",
      description: "Admins: take a show down (it disappears for everyone but its creator).",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        if (!(await isAdmin(requireUserId(ctx)))) throw forbidden("Only admins can hide events");
        const exists = await db().event.findUnique({ where: { id }, select: { id: true } });
        if (!exists) throw notFound("Event");
        return db().event.update({ ...query, where: { id }, data: { status: "HIDDEN" } });
      },
    }),

    restoreEvent: t.prismaField({
      type: "Event",
      description: "Admins: put a show that was taken down back on the listings.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        if (!(await isAdmin(requireUserId(ctx)))) throw forbidden("Only admins can restore events");
        const event = await db().event.findUnique({ where: { id }, select: { status: true } });
        if (!event) throw notFound("Event");
        if (event.status !== "HIDDEN") throw badInput("This show isn't hidden");
        const done = await db().event.update({
          ...query,
          where: { id },
          data: { status: "ACTIVE" },
        });
        await announceShow(db(), id);
        return done;
      },
    }),
  }));

  return { ArtistLinksRef };
}
