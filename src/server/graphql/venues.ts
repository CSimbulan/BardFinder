import { showDay } from "../../lib/events";
import { dayAsDate, torontoDay, torontoTime } from "../../lib/toronto-time";
import {
  CLAIMS_PER_DAY,
  isSecureType,
  neighbourhoodPin,
  openSlotSchema,
  playRequestSchema,
  PLAY_REQUESTS_PER_DAY,
  SLOT_APPLICATIONS_PER_DAY,
  slotApplicationSchema,
  SLOTS_PER_DAY,
  submissionParts,
  venueClaimSchema,
  venueSubmissionSchema,
  VENUE_SUBMISSIONS_PER_DAY,
} from "../../lib/venue-forms";
import { db, type Tx } from "../db/client";
import { venueDeciders } from "../events/access";
import { emailNotice, notify, notifyAdmins } from "../notify";
import { validHours } from "../venues/hours";
import { deleteVenue, keepVenue, removalDeadline } from "../venues/removal";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import type { Builder } from "./builder";
import type { OneOffTypes } from "./one-offs";
import { hostRecordFor, newShowCode, upcomingHosted } from "../hosting";
import { TRUSTED_UPCOMING_MAX } from "../../lib/hosting";
import { addDays as addDay } from "../../lib/toronto-time";
import {
  bandListOn,
  isOneOff,
  ONE_OFF_HOST_ONLY,
  parseAccess,
  parseLineup,
  PENDING_ONE_OFFS_MAX,
  showDays,
} from "../../lib/one-offs";
import type { Prisma } from "../../generated/prisma/client";
import type { Context } from "./context";
import { asPlayer, isAdmin, limitMessage, requireAdmin } from "./access";
import { badInput, forbidden, notFound, parse, requireUserId } from "./errors";

// Venues players add (Add Venue), claim and book (Request to Play, open slots), each venue
// manager's dashboard, and the admin tools. Every rule is checked here; the browser only asks.

/** "YYYY-MM-DD" for a date-only column. */
const dayText = (date: Date) => date.toISOString().slice(0, 10);

/** Whether the signed-in user runs this venue (its manager) or is an admin. */
async function canManage(ctx: Context, venue: { ownerId: string | null }) {
  return ctx.userId !== null && (venue.ownerId === ctx.userId || (await isAdmin(ctx)));
}

/** Admin removal actions only work on venues left to the admins. */
async function requireAwaitingRemoval(venueId: string) {
  const venue = await db().venue.findUnique({
    where: { id: venueId },
    select: { removalRequestedAt: true },
  });
  if (!venue) throw notFound("Venue");
  if (!venue.removalRequestedAt) throw badInput("That venue isn't waiting to be removed");
}

/** The venue, if the signed-in user may manage it; otherwise NOT_FOUND (ids don't leak). */
async function requireManagedVenue(ctx: Context, venueId: string) {
  requireUserId(ctx);
  const venue = await db().venue.findUnique({
    where: { id: venueId },
    select: { id: true, ownerId: true },
  });
  if (!venue || !(await canManage(ctx, venue))) throw notFound("Venue");
  return venue;
}

/** Turns down everyone still waiting on a slot (but `except`); returns who, to tell them. */
async function turnDownWaiting(tx: Tx, slotId: string, except?: string) {
  const where = { slotId, status: "PENDING" as const, ...(except && { id: { not: except } }) };
  const waiting = await tx.slotApplication.findMany({ where, select: { userId: true } });
  await tx.slotApplication.updateMany({
    where,
    data: { status: "DECLINED", respondedAt: new Date() },
  });
  return waiting.map((a) => a.userId);
}

const playerName = async (userId: string | null) =>
  userId
    ? ((await db().profile.findUnique({ where: { userId }, select: { playerName: true } }))
        ?.playerName ?? null)
    : null;

/** Adds venue submissions, claims, Request to Play, open slots and the admin tools. */
export function addVenueSchema(builder: Builder, oneOffTypes: OneOffTypes) {
  const { AccessInput, LineupDayInput, AccessRef, LineupDayRef } = oneOffTypes;
  const ReviewStatus = builder.enumType("ReviewStatus", {
    values: {
      PENDING: { description: "Waiting for an admin." },
      APPROVED: {},
      REJECTED: {},
    } as const,
  });
  const PlayRequestStatus = builder.enumType("PlayRequestStatus", {
    values: { PENDING: {}, APPROVED: {}, DECLINED: {} } as const,
  });
  const OpenSlotStatus = builder.enumType("OpenSlotStatus", {
    values: { OPEN: {}, FILLED: {}, CANCELLED: {} } as const,
  });

  const SlotApplicationStatus = builder.enumType("SlotApplicationStatus", {
    values: {
      PENDING: { description: "Waiting for the venue." },
      ACCEPTED: { description: "The venue picked this act; the slot is filled." },
      DECLINED: { description: "The venue went with another act." },
    } as const,
  });

  builder.prismaObject("VenueSubmission", {
    description: "A venue a player asked to add. Seen by them and by admins.",
    fields: (t) => ({
      id: t.exposeID("id"),
      venueType: t.exposeString("venueType"),
      name: t.exposeString("name"),
      description: t.exposeString("description"),
      address: t.exposeString("address"),
      latitude: t.exposeFloat("latitude"),
      longitude: t.exposeFloat("longitude"),
      eventDate: t.string({
        nullable: true,
        description: "YYYY-MM-DD",
        resolve: (s) => (s.eventDate ? dayText(s.eventDate) : null),
      }),
      capacity: t.exposeInt("capacity", { nullable: true }),
      endDate: t.string({
        nullable: true,
        description: "YYYY-MM-DD: the last day of a show that runs several.",
        resolve: (s) => (s.endDate ? dayText(s.endDate) : null),
      }),
      startTime: t.exposeString("startTime", { nullable: true }),
      endTime: t.exposeString("endTime", { nullable: true }),
      genre: t.exposeString("genre", { nullable: true }),
      admission: t.exposeString("admission", { nullable: true }),
      coverCents: t.exposeInt("coverCents", { nullable: true }),
      ageLimit: t.exposeString("ageLimit", { nullable: true }),
      lineup: t.field({ type: [LineupDayRef], resolve: (s) => parseLineup(s.lineup) }),
      rainPlan: t.exposeString("rainPlan", { nullable: true }),
      rainNote: t.exposeString("rainNote", { nullable: true }),
      directions: t.exposeString("directions", { nullable: true }),
      access: t.field({ type: AccessRef, nullable: true, resolve: (s) => parseAccess(s.access) }),
      confirmedHouseRules: t.exposeBoolean("confirmedHouseRules"),
      phone: t.exposeString("phone", { nullable: true }),
      website: t.exposeString("website", { nullable: true }),
      instagram: t.exposeString("instagram", { nullable: true }),
      facebook: t.exposeString("facebook", { nullable: true }),
      socialLink: t.exposeString("socialLink", { nullable: true }),
      confirmedAdult: t.exposeBoolean("confirmedAdult"),
      confirmedPermission: t.exposeBoolean("confirmedPermission"),
      confirmedAt: t.expose("confirmedAt", { type: "DateTime" }),
      status: t.expose("status", { type: ReviewStatus }),
      reviewNote: t.exposeString("reviewNote", { nullable: true }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      venueId: t.exposeID("venueId", { nullable: true }),
      submitterName: t.string({
        nullable: true,
        description: "The submitter's player name.",
        resolve: (s) => playerName(s.submittedById),
      }),
    }),
  });

  builder.prismaObject("VenueClaim", {
    description: "A player asking to manage a venue. Seen by them and by admins.",
    fields: (t) => ({
      id: t.exposeID("id"),
      role: t.exposeString("role", { description: "owner, manager or booker" }),
      status: t.expose("status", { type: ReviewStatus }),
      reviewNote: t.exposeString("reviewNote", { nullable: true }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      contactName: t.exposeString("contactName"),
      contactEmail: t.exposeString("contactEmail", {
        description: "The address they typed for this claim (not their account's).",
      }),
      contactPhone: t.exposeString("contactPhone", { nullable: true }),
      claimantName: t.string({
        nullable: true,
        description: "The claimant's player name.",
        resolve: (c) => playerName(c.userId),
      }),
      venue: t.relation("venue"),
    }),
  });

  builder.prismaObject("PlayRequest", {
    description: "An artist asking a venue for a gig. Seen by them and the venue's manager.",
    fields: (t) => ({
      id: t.exposeID("id"),
      artistName: t.exposeString("artistName"),
      genre: t.exposeString("genre", { nullable: true }),
      spotifyUrl: t.exposeString("spotifyUrl", { nullable: true }),
      instagram: t.exposeString("instagram", { nullable: true }),
      message: t.exposeString("message", { nullable: true }),
      preferredDate: t.string({
        nullable: true,
        description: "YYYY-MM-DD",
        resolve: (r) => (r.preferredDate ? dayText(r.preferredDate) : null),
      }),
      status: t.expose("status", { type: PlayRequestStatus }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      respondedAt: t.expose("respondedAt", { type: "DateTime", nullable: true }),
      playerName: t.string({ nullable: true, resolve: (r) => playerName(r.userId) }),
      venue: t.relation("venue"),
    }),
  });

  builder.prismaObject("SlotApplication", {
    description: "An artist applying for an open slot. Seen by the venue's manager.",
    fields: (t) => ({
      id: t.exposeID("id"),
      artistName: t.exposeString("artistName"),
      status: t.expose("status", { type: SlotApplicationStatus }),
      spotifyUrl: t.exposeString("spotifyUrl", { nullable: true }),
      instagram: t.exposeString("instagram", { nullable: true }),
      message: t.exposeString("message", { nullable: true }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      playerName: t.string({ nullable: true, resolve: (a) => playerName(a.userId) }),
    }),
  });

  builder.prismaObject("OpenSlot", {
    description: "A night a venue is looking for an act for.",
    fields: (t) => ({
      id: t.exposeID("id"),
      title: t.exposeString("title"),
      date: t.string({ description: "YYYY-MM-DD", resolve: (s) => dayText(s.day) }),
      genres: t.exposeStringList("genres"),
      pay: t.exposeString("pay", { nullable: true }),
      description: t.exposeString("description", { nullable: true }),
      status: t.expose("status", { type: OpenSlotStatus }),
      appliedByMe: t.boolean({
        resolve: async (slot, _args, ctx) =>
          ctx.userId !== null &&
          (await db().slotApplication.count({
            where: { slotId: slot.id, userId: ctx.userId },
          })) > 0,
      }),
      applications: t.prismaField({
        type: ["SlotApplication"],
        description: "Who applied, newest first. Only the venue's manager (and admins).",
        resolve: async (query, slot, _args, ctx) => {
          const venue = await db().venue.findUnique({
            where: { id: slot.venueId },
            select: { ownerId: true },
          });
          if (!venue || !(await canManage(ctx, venue))) throw forbidden();
          return db().slotApplication.findMany({
            ...query,
            where: { slotId: slot.id },
            orderBy: { createdAt: "desc" },
          });
        },
      }),
    }),
  });

  const VenueRemoval = builder
    .objectRef<{
      requestedAt: Date;
      deadline: Date;
      formerUsername: string | null;
      formerEmail: string | null;
      addedByPlayer: boolean;
    }>("VenueRemoval")
    .implement({
      description:
        "A venue whose manager deleted their account and left it to the admins. Admins only.",
      fields: (t) => ({
        requestedAt: t.expose("requestedAt", { type: "DateTime" }),
        deadline: t.expose("deadline", {
          type: "DateTime",
          description: "When an admin should have kept, given away or deleted it by.",
        }),
        overdue: t.boolean({ resolve: (r) => r.deadline.getTime() < Date.now() }),
        formerUsername: t.exposeString("formerUsername", { nullable: true }),
        formerEmail: t.exposeString("formerEmail", { nullable: true }),
        addedByPlayer: t.exposeBoolean("addedByPlayer", {
          description:
            "Added through Add Venue, so Delete removes it for good; otherwise a sync would bring it back, so Delete hides it.",
        }),
      }),
    });

  builder.prismaObjectFields("Venue", (t) => ({
    hasManager: t.boolean({
      description: "Whether someone runs this venue on BardFinder.",
      resolve: (venue) => venue.ownerId !== null,
    }),
    managedByMe: t.boolean({
      resolve: (venue, _args, ctx) => ctx.userId !== null && venue.ownerId === ctx.userId,
    }),
    canManage: t.boolean({
      description:
        "Whether the signed-in user can open the venue's dashboard (its manager, or an admin).",
      resolve: (venue, _args, ctx) => canManage(ctx, venue),
    }),
    hidden: t.exposeBoolean("hidden", { description: "Taken off the map by an admin." }),
    pendingRemoval: t.field({
      type: VenueRemoval,
      nullable: true,
      description:
        "Admins: set while the venue waits for an admin because its manager deleted their account.",
      resolve: async (venue, _args, ctx) =>
        venue.removalRequestedAt && (await isAdmin(ctx))
          ? {
              requestedAt: venue.removalRequestedAt,
              deadline: removalDeadline(venue.removalRequestedAt),
              formerUsername: venue.formerOwnerUsername,
              formerEmail: venue.formerOwnerEmail,
              addedByPlayer: venue.source === "USER",
            }
          : null,
    }),
    hoursOverride: t.exposeString("hoursOverride", {
      nullable: true,
      description: "Hours the manager or an admin entered (they win over OpenStreetMap's).",
    }),
    myClaim: t.prismaField({
      type: "VenueClaim",
      nullable: true,
      description: "The signed-in player's latest claim on this venue.",
      resolve: (query, venue, _args, ctx) =>
        ctx.userId
          ? db().venueClaim.findFirst({
              ...query,
              where: { venueId: venue.id, userId: ctx.userId },
              orderBy: { createdAt: "desc" },
            })
          : null,
    }),
    myPlayRequest: t.prismaField({
      type: "PlayRequest",
      nullable: true,
      description: "The signed-in player's latest Request to Play here.",
      resolve: (query, venue, _args, ctx) =>
        ctx.userId
          ? db().playRequest.findFirst({
              ...query,
              where: { venueId: venue.id, userId: ctx.userId },
              orderBy: { createdAt: "desc" },
            })
          : null,
    }),
    openSlots: t.prismaField({
      type: ["OpenSlot"],
      description: "Open nights from today on, earliest first.",
      resolve: (query, venue) =>
        db().openSlot.findMany({
          ...query,
          where: { venueId: venue.id, status: "OPEN", day: { gte: dayAsDate(torontoDay()) } },
          orderBy: [{ day: "asc" }, { createdAt: "asc" }],
          take: 20,
        }),
    }),
    playRequests: t.prismaField({
      type: ["PlayRequest"],
      description: "Requests to Play here, newest first. Only the venue's manager (and admins).",
      resolve: async (query, venue, _args, ctx) => {
        if (!(await canManage(ctx, venue))) throw forbidden();
        return db().playRequest.findMany({
          ...query,
          where: { venueId: venue.id },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
      },
    }),
    managedSlots: t.prismaField({
      type: ["OpenSlot"],
      description:
        "Open and filled slots from today on, earliest first. Only the venue's manager (and admins).",
      resolve: async (query, venue, _args, ctx) => {
        if (!(await canManage(ctx, venue))) throw forbidden();
        return db().openSlot.findMany({
          ...query,
          where: {
            venueId: venue.id,
            status: { in: ["OPEN", "FILLED"] },
            day: { gte: dayAsDate(torontoDay()) },
          },
          orderBy: [{ day: "asc" }, { createdAt: "asc" }],
        });
      },
    }),
  }));

  // ── Inputs ──

  const VenueSubmissionInput = builder.inputType("VenueSubmissionInput", {
    description: "Add Venue's form. Dates are Toronto's (YYYY-MM-DD).",
    fields: (t) => ({
      venueType: t.string({ required: true }),
      name: t.string({ required: true }),
      description: t.string({ required: true }),
      address: t.string({ required: true }),
      latitude: t.float(),
      longitude: t.float(),
      eventDate: t.string(),
      capacity: t.int(),
      phone: t.string(),
      website: t.string(),
      instagram: t.string(),
      facebook: t.string(),
      socialLink: t.string(),
      confirmAccurate: t.boolean({ required: true }),
      confirmAdult: t.boolean({ required: true }),
      confirmPermission: t.boolean({ required: true }),
      endDate: t.string(),
      startTime: t.string(),
      endTime: t.string(),
      genre: t.string(),
      admission: t.string({ description: "FREE, PWYC or COVER" }),
      cover: t.float({ description: "Dollars, for a cover charge." }),
      ageLimit: t.string({ description: "ALL_AGES or AGE_19" }),
      lineup: t.field({ type: [LineupDayInput] }),
      rainPlan: t.string(),
      rainNote: t.string(),
      access: t.field({ type: AccessInput }),
      reuseVenueId: t.string({ description: "A spot the submitter hosted at before." }),
      directions: t.string({ description: "How to find the way in." }),
      confirmHouseRules: t.boolean(),
    }),
  });

  const VenueClaimInput = builder.inputType("VenueClaimInput", {
    fields: (t) => ({
      contactName: t.string({ required: true }),
      contactEmail: t.string({ required: true }),
      contactPhone: t.string(),
      role: t.string({ required: true, description: "owner, manager or booker" }),
    }),
  });

  const PlayRequestInput = builder.inputType("PlayRequestInput", {
    fields: (t) => ({
      artistName: t.string({ required: true }),
      genre: t.string(),
      spotifyUrl: t.string(),
      instagram: t.string(),
      message: t.string(),
      preferredDate: t.string({ description: "YYYY-MM-DD" }),
    }),
  });

  const SlotApplicationInput = builder.inputType("SlotApplicationInput", {
    fields: (t) => ({
      artistName: t.string({ required: true }),
      spotifyUrl: t.string(),
      instagram: t.string(),
      message: t.string(),
    }),
  });

  const OpenSlotInput = builder.inputType("OpenSlotInput", {
    fields: (t) => ({
      title: t.string({ required: true }),
      date: t.string({ required: true, description: "YYYY-MM-DD" }),
      pay: t.string(),
      description: t.string(),
      genres: t.stringList(),
    }),
  });

  const AdminStats = builder
    .objectRef<{
      venues: number;
      events: number;
      players: number;
      rsvps: number;
    }>("AdminStats")
    .implement({
      description: "Counts for the admin page.",
      fields: (t) => ({
        venues: t.exposeInt("venues", { description: "Visible venues." }),
        events: t.exposeInt("events", { description: "Upcoming listed shows." }),
        players: t.exposeInt("players", { description: "Players with a character." }),
        rsvps: t.exposeInt("rsvps", { description: "Going, for upcoming shows." }),
      }),
    });

  // ── Reads ──

  builder.queryFields((t) => ({
    mySubmissions: t.prismaField({
      type: ["VenueSubmission"],
      description: "The signed-in player's Add Venue submissions, newest first.",
      resolve: (query, _root, _args, ctx) =>
        db().venueSubmission.findMany({
          ...query,
          where: { submittedById: requireUserId(ctx) },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
    }),
    managedVenues: t.prismaField({
      type: ["Venue"],
      description: "Venues the signed-in player manages.",
      resolve: (query, _root, _args, ctx) =>
        db().venue.findMany({
          ...query,
          where: { ownerId: requireUserId(ctx) },
          orderBy: { name: "asc" },
        }),
    }),
    adminStats: t.field({
      type: AdminStats,
      resolve: async (_root, _args, ctx) => {
        await requireAdmin(ctx);
        const from = torontoDayRange().gte;
        const upcoming = {
          status: "ACTIVE" as const,
          startsAt: { gte: from },
          venue: VISIBLE_VENUE,
        };
        const [venues, events, players, rsvps] = await Promise.all([
          db().venue.count({ where: VISIBLE_VENUE }),
          db().event.count({ where: upcoming }),
          db().profile.count({ where: { characterCreated: true } }),
          db().rsvp.count({ where: { event: upcoming } }),
        ]);
        return { venues, events, players, rsvps };
      },
    }),
    pendingVenueSubmissions: t.prismaField({
      type: ["VenueSubmission"],
      description: "Admins: submissions waiting for review, oldest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().venueSubmission.findMany({
          ...query,
          where: { status: "PENDING" },
          orderBy: { createdAt: "asc" },
          take: 100,
        });
      },
    }),
    pendingVenueClaims: t.prismaField({
      type: ["VenueClaim"],
      description: "Admins: claims waiting for review, oldest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().venueClaim.findMany({
          ...query,
          where: { status: "PENDING" },
          orderBy: { createdAt: "asc" },
          take: 100,
        });
      },
    }),
    venuesAwaitingRemoval: t.prismaField({
      type: ["Venue"],
      description:
        "Admins: venues whose manager deleted their account and left them to the admins, oldest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().venue.findMany({
          ...query,
          where: { removalRequestedAt: { not: null } },
          orderBy: { removalRequestedAt: "asc" },
          take: 200,
        });
      },
    }),
    hiddenVenues: t.prismaField({
      type: ["Venue"],
      description: "Admins: venues taken off the map.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().venue.findMany({
          ...query,
          where: { hidden: true, removalRequestedAt: null },
          orderBy: { name: "asc" },
          take: 200,
        });
      },
    }),
    pendingEvents: t.prismaField({
      type: ["Event"],
      description: "Admins: players' shows waiting for approval, soonest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().event.findMany({
          ...query,
          where: { status: "PENDING" },
          orderBy: { startsAt: "asc" },
          take: 100,
        });
      },
    }),
    recentPlayerEvents: t.prismaField({
      type: ["Event"],
      description: "Admins: upcoming shows players created, newest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().event.findMany({
          ...query,
          where: { source: "USER", status: "ACTIVE", startsAt: { gte: torontoDayRange().gte } },
          orderBy: { createdAt: "desc" },
          take: 50,
        });
      },
    }),
  }));

  // ── Changes ──

  builder.mutationFields((t) => ({
    submitVenue: t.prismaField({
      type: "VenueSubmission",
      description: `Ask to add a venue (an admin reviews it). Needs a confirmed email; at most ${VENUE_SUBMISSIONS_PER_DAY} a day.`,
      args: { input: t.arg({ type: VenueSubmissionInput, required: true }) },
      resolve: (query, _root, { input }, ctx) => {
        const userId = requireUserId(ctx);
        const form = parse(venueSubmissionSchema(torontoDay()), submissionParts(input));
        const { details } = form;
        const secure = isSecureType(details.venueType);
        return asPlayer(userId, "add venues", async (tx) => {
          const today = await tx.venueSubmission.count({
            where: { submittedById: userId, createdAt: torontoDayRange() },
          });
          if (today >= VENUE_SUBMISSIONS_PER_DAY) {
            throw badInput(limitMessage(VENUE_SUBMISSIONS_PER_DAY, "add venues"));
          }
          const oneOff = isOneOff(details.venueType);
          // Trusted hosts' shows go live right away, while they have few coming up.
          const trusted =
            oneOff &&
            (await hostRecordFor(tx, userId)).level !== "NEW" &&
            (await upcomingHosted(tx, userId)) < TRUSTED_UPCOMING_MAX;
          if (oneOff && !trusted) {
            const waiting = await tx.venueSubmission.count({
              where: {
                submittedById: userId,
                status: "PENDING",
                venueType: { in: ["popup", "house_show"] },
              },
            });
            if (waiting >= PENDING_ONE_OFFS_MAX) {
              throw badInput(
                `You have ${waiting} shows waiting for a check. Post more once they're looked at.`,
              );
            }
          }
          const reuseVenueId =
            oneOff && details.reuseVenueId
              ? ((
                  await tx.venue.findFirst({
                    where: {
                      id: details.reuseVenueId,
                      ownerId: userId,
                      venueType: details.venueType,
                    },
                    select: { id: true },
                  })
                )?.id ?? null)
              : null;
          const created = await tx.venueSubmission.create({
            data: {
              showCode: oneOff ? await newShowCode(tx) : null,
              submittedById: userId,
              venueType: details.venueType,
              name: details.name,
              description: details.description,
              address: details.address,
              latitude: details.latitude,
              longitude: details.longitude,
              eventDate: details.eventDate ? dayAsDate(details.eventDate) : null,
              capacity: details.capacity,
              phone: details.phone,
              website: details.website,
              instagram: details.instagram,
              facebook: details.facebook,
              socialLink: secure ? form.socialLink : null,
              confirmedAdult: secure && form.confirmAdult,
              confirmedPermission: secure && form.confirmPermission,
              ...(oneOff
                ? {
                    endDate:
                      details.endDate && details.endDate !== details.eventDate
                        ? dayAsDate(details.endDate)
                        : null,
                    startTime: details.startTime,
                    endTime: details.endTime,
                    genre: details.genre,
                    admission: details.admission,
                    coverCents:
                      details.admission === "COVER" && details.cover
                        ? Math.round(details.cover * 100)
                        : null,
                    ageLimit: details.ageLimit,
                    lineup: details.lineup.length ? details.lineup : undefined,
                    rainPlan: details.venueType === "popup" ? details.rainPlan : null,
                    rainNote: details.venueType === "popup" ? details.rainNote : null,
                    access: (details.access ?? undefined) as Prisma.InputJsonValue | undefined,
                    reuseVenueId,
                    directions: details.directions,
                    confirmedHouseRules: form.confirmHouseRules === true,
                  }
                : {}),
            },
          });
          if (trusted) {
            const { venueId, reused } = await approveOneOff(tx, created);
            return tx.venueSubmission.update({
              ...query,
              where: { id: created.id },
              data: {
                status: "APPROVED",
                reviewedAt: new Date(),
                reviewNote: "Live right away: you're a trusted host.",
                venueId: reused ? null : venueId,
              },
            });
          }
          await notifyAdmins(
            {
              kind: "ADMIN_REVIEW",
              title: `${oneOff ? "New show" : "New venue"} to check: ${details.name}`,
              body: "A player asked to add it to the map. Review it on the Admin page.",
              link: "/admin",
            },
            { tx },
          );
          return tx.venueSubmission.findUniqueOrThrow({ ...query, where: { id: created.id } });
        });
      },
    }),

    reviewVenueSubmission: t.prismaField({
      type: "VenueSubmission",
      description:
        "Admins: approve a submission (it becomes a venue on the map) or reject it with a note.",
      args: {
        id: t.arg.id({ required: true }),
        approve: t.arg.boolean({ required: true }),
        makeManager: t.arg.boolean({ description: "Approving: the submitter runs the venue." }),
        note: t.arg.string({ description: "Rejecting: why, shown to the submitter." }),
      },
      resolve: async (query, _root, { id, approve, makeManager, note }, ctx) => {
        const adminId = await requireAdmin(ctx);
        return db().$transaction(async (tx) => {
          const [locked] = await tx.$queryRaw<{ status: string }[]>`
            SELECT "status" FROM "VenueSubmission" WHERE "id" = ${id} FOR UPDATE`;
          if (!locked) throw notFound("Submission");
          if (locked.status !== "PENDING") throw badInput("This submission was already reviewed");
          const s = await tx.venueSubmission.findUniqueOrThrow({ where: { id } });
          const reviewed = { reviewedById: adminId, reviewedAt: new Date() };
          if (!approve) {
            const reviewNote = note?.trim().slice(0, 300) || null;
            await notify(
              [s.submittedById],
              {
                kind: "VENUE_REVIEW",
                title: `${s.name} wasn't added`,
                body: reviewNote ?? "An admin couldn't add it to the map.",
                link: "/help",
              },
              { tx, email: true },
            );
            return tx.venueSubmission.update({
              ...query,
              where: { id },
              data: { ...reviewed, status: "REJECTED", reviewNote },
            });
          }
          if (isOneOff(s.venueType)) {
            const { venueId, firstEventId, reused } = await approveOneOff(tx, s);
            const days = s.eventDate
              ? showDays(dayText(s.eventDate), s.endDate && dayText(s.endDate))
              : [];
            await notify(
              [s.submittedById],
              {
                kind: "VENUE_REVIEW",
                title: `${s.name} is on the map`,
                body:
                  days.length > 1
                    ? `An admin checked it: all ${days.length} days are live. You run it: edit, cancel or switch on the rain plan from the show page.`
                    : "An admin checked it and it's live. You run it: edit, cancel or switch on the rain plan from the show page.",
                link: firstEventId ? `/event/${firstEventId}` : `/venue/${venueId}`,
              },
              { tx, email: true },
            );
            return tx.venueSubmission.update({
              ...query,
              where: { id },
              // A spot links to the submission that made it; a reused one is found by its shows.
              data: { ...reviewed, status: "APPROVED", venueId: reused ? null : venueId },
            });
          }
          // House shows go on the map at the neighbourhood, not the house.
          const house = s.venueType === "house_show";
          const venue = await tx.venue.create({
            data: {
              id: `user-${s.id}`,
              name: s.name,
              latitude: house ? neighbourhoodPin(s.latitude) : s.latitude,
              longitude: house ? neighbourhoodPin(s.longitude) : s.longitude,
              address: s.address,
              venueType: s.venueType,
              phone: s.phone,
              website: s.website,
              instagram: s.instagram,
              source: "USER",
              ownerId: makeManager ? s.submittedById : null,
            },
          });
          await notify(
            [s.submittedById],
            {
              kind: "VENUE_REVIEW",
              title: `${s.name} is on the map`,
              body: makeManager
                ? `An admin added it, and you run it. Post your first show so people find it.`
                : "An admin added it. Thanks for helping fill the map.",
              link: makeManager ? `/create-event?venue=${venue.id}` : `/venue/${venue.id}`,
            },
            { tx, email: true },
          );
          return tx.venueSubmission.update({
            ...query,
            where: { id },
            data: { ...reviewed, status: "APPROVED", venueId: venue.id },
          });
        });
      },
    }),

    claimVenue: t.prismaField({
      type: "VenueClaim",
      description: `Ask to manage a venue (an admin checks it). At most ${CLAIMS_PER_DAY} a day.`,
      args: {
        venueId: t.arg.id({ required: true }),
        input: t.arg({ type: VenueClaimInput, required: true }),
      },
      resolve: async (query, _root, { venueId, input }, ctx) => {
        const userId = requireUserId(ctx);
        const form = parse(venueClaimSchema, input);
        return asPlayer(userId, "claim venues", async (tx) => {
          const venue = await tx.venue.findFirst({
            where: { id: venueId, ...VISIBLE_VENUE },
            select: { ownerId: true },
          });
          if (!venue) throw notFound("Venue");
          if (venue.ownerId === userId) throw badInput("You already manage this venue");
          if (venue.ownerId) throw badInput("This venue already has a manager");
          const pending = await tx.venueClaim.count({
            where: { venueId, userId, status: "PENDING" },
          });
          if (pending) throw badInput("You already have a pending claim for this venue");
          const today = await tx.venueClaim.count({
            where: { userId, createdAt: torontoDayRange() },
          });
          if (today >= CLAIMS_PER_DAY) throw badInput(limitMessage(CLAIMS_PER_DAY, "claim venues"));
          const claim = await tx.venueClaim.create({
            ...query,
            data: { venueId, userId, ...form },
          });
          const name = await tx.venue.findUniqueOrThrow({ where: { id: venueId } });
          await notifyAdmins(
            {
              kind: "ADMIN_REVIEW",
              title: `Someone wants to run ${name.name}`,
              body: `${form.contactName} (${form.role}) claimed it. Check it on the Admin page.`,
              link: "/admin",
            },
            { tx },
          );
          return claim;
        });
      },
    }),

    reviewVenueClaim: t.prismaField({
      type: "VenueClaim",
      description: "Admins: approve a claim (they become the venue's manager) or reject it.",
      args: {
        id: t.arg.id({ required: true }),
        approve: t.arg.boolean({ required: true }),
        note: t.arg.string({ description: "Rejecting: why, shown to the claimant." }),
      },
      resolve: async (query, _root, { id, approve, note }, ctx) => {
        const adminId = await requireAdmin(ctx);
        return db().$transaction(async (tx) => {
          const [locked] = await tx.$queryRaw<{ status: string; venueId: string }[]>`
            SELECT "status", "venueId" FROM "VenueClaim" WHERE "id" = ${id} FOR UPDATE`;
          if (!locked) throw notFound("Claim");
          if (locked.status !== "PENDING") throw badInput("This claim was already reviewed");
          const reviewed = { reviewedById: adminId, reviewedAt: new Date() };
          const venueName = (
            await tx.venue.findUniqueOrThrow({
              where: { id: locked.venueId },
              select: { name: true },
            })
          ).name;
          if (!approve) {
            const reviewNote = note?.trim().slice(0, 300) || null;
            const claim = await tx.venueClaim.update({
              ...query,
              where: { id },
              data: { ...reviewed, status: "REJECTED", reviewNote },
            });
            const { userId } = await tx.venueClaim.findUniqueOrThrow({
              where: { id },
              select: { userId: true },
            });
            await notify(
              [userId],
              {
                kind: "VENUE_MANAGER",
                title: `Your claim for ${venueName} wasn't approved`,
                body: reviewNote ?? "An admin couldn't confirm you run it. Tap to ask us about it.",
                link: "/help",
              },
              { tx, email: true },
            );
            return claim;
          }
          // Only one claim per venue can win, even when two admins approve at once.
          await tx.$queryRaw`SELECT "id" FROM "Venue" WHERE "id" = ${locked.venueId} FOR UPDATE`;
          const claim = await tx.venueClaim.findUniqueOrThrow({ where: { id } });
          const venue = await tx.venue.findUniqueOrThrow({
            where: { id: claim.venueId },
            select: { ownerId: true },
          });
          if (venue.ownerId) throw badInput("This venue already has a manager");
          await tx.venue.update({ where: { id: claim.venueId }, data: { ownerId: claim.userId } });
          const others = await tx.venueClaim.findMany({
            where: { venueId: claim.venueId, status: "PENDING", id: { not: id } },
            select: { userId: true },
          });
          await tx.venueClaim.updateMany({
            where: { venueId: claim.venueId, status: "PENDING", id: { not: id } },
            data: { ...reviewed, status: "REJECTED", reviewNote: "Another claim was approved" },
          });
          await notify(
            [claim.userId],
            {
              kind: "VENUE_MANAGER",
              title: `You run ${venueName} now`,
              body: "An admin approved your claim. Post open slots and answer requests from its page.",
              link: `/venue/${claim.venueId}`,
            },
            { tx, email: true },
          );
          await notify(
            others.map((o) => o.userId).filter((u) => u !== claim.userId),
            {
              kind: "VENUE_MANAGER",
              title: `Your claim for ${venueName} wasn't approved`,
              body: "Someone else's claim to run it was approved. Tap to ask us about it.",
              link: "/help",
            },
            { tx },
          );
          return tx.venueClaim.update({
            ...query,
            where: { id },
            data: { ...reviewed, status: "APPROVED" },
          });
        });
      },
    }),

    setVenueHidden: t.prismaField({
      type: "Venue",
      description: "Admins: take a venue off the map (and its shows out of lists), or put it back.",
      args: { venueId: t.arg.id({ required: true }), hidden: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { venueId, hidden }, ctx) => {
        await requireAdmin(ctx);
        const exists = await db().venue.findUnique({
          where: { id: venueId },
          select: { id: true },
        });
        if (!exists) throw notFound("Venue");
        return db().venue.update({ ...query, where: { id: venueId }, data: { hidden } });
      },
    }),

    keepVenue: t.prismaField({
      type: "Venue",
      description:
        "Admins: a venue left to the admins goes back on the map with no manager (ask someone to run it from Owners).",
      args: { venueId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { venueId }, ctx) => {
        await requireAdmin(ctx);
        await requireAwaitingRemoval(venueId);
        await db().$transaction((tx) => keepVenue(tx, venueId));
        return db().venue.findUniqueOrThrow({ ...query, where: { id: venueId } });
      },
    }),

    deleteVenue: t.boolean({
      description:
        "Admins: remove a venue left to the admins. Added venues are deleted with their shows; synced ones (which a sync would bring back) stay hidden with no manager. True if deleted, false if hidden.",
      args: { venueId: t.arg.id({ required: true }) },
      resolve: async (_root, { venueId }, ctx) => {
        await requireAdmin(ctx);
        await requireAwaitingRemoval(venueId);
        return db().$transaction((tx) => deleteVenue(tx, venueId));
      },
    }),

    setVenueHours: t.prismaField({
      type: "Venue",
      description:
        "The venue's manager or an admin: set its opening hours (OpenStreetMap format), or clear them to use OpenStreetMap's.",
      args: { venueId: t.arg.id({ required: true }), hours: t.arg.string() },
      resolve: async (query, _root, { venueId, hours }, ctx) => {
        await requireManagedVenue(ctx, venueId);
        const value = hours?.trim() || null;
        if (value !== null && !validHours(value)) throw badInput("Those hours couldn't be read");
        return db().venue.update({
          ...query,
          where: { id: venueId },
          data: { hoursOverride: value },
        });
      },
    }),

    requestToPlay: t.prismaField({
      type: "PlayRequest",
      description: `Ask a venue for a gig. One waiting request per venue; at most ${PLAY_REQUESTS_PER_DAY} a day.`,
      args: {
        venueId: t.arg.id({ required: true }),
        input: t.arg({ type: PlayRequestInput, required: true }),
      },
      resolve: async (query, _root, { venueId, input }, ctx) => {
        const userId = requireUserId(ctx);
        const form = parse(playRequestSchema(torontoDay()), input);
        const created = await asPlayer(userId, "send requests", async (tx) => {
          const venue = await tx.venue.findFirst({
            where: { id: venueId, ...VISIBLE_VENUE },
            select: { ownerId: true },
          });
          if (!venue) throw notFound("Venue");
          if (venue.ownerId === userId) throw badInput("You manage this venue");
          const pending = await tx.playRequest.count({
            where: { venueId, userId, status: "PENDING" },
          });
          if (pending) throw badInput("You already have a request waiting here");
          const today = await tx.playRequest.count({
            where: { userId, createdAt: torontoDayRange() },
          });
          if (today >= PLAY_REQUESTS_PER_DAY) {
            throw badInput(limitMessage(PLAY_REQUESTS_PER_DAY, "send requests"));
          }
          return tx.playRequest.create({
            ...query,
            data: {
              venueId,
              userId,
              artistName: form.artistName,
              genre: form.genre,
              spotifyUrl: form.spotifyUrl,
              instagram: form.instagram,
              message: form.message,
              preferredDate: form.preferredDate ? dayAsDate(form.preferredDate) : null,
            },
          });
        });
        // The request waits in the venue's Inbox (myVenuePlayRequests); this emails them too.
        const [deciders, venue] = await Promise.all([
          venueDeciders(db(), venueId),
          db().venue.findUniqueOrThrow({ where: { id: venueId }, select: { name: true } }),
        ]);
        void emailNotice(
          deciders.filter((id) => id !== userId),
          {
            kind: "PLAY_REQUEST",
            title: `${form.artistName} wants to play ${venue.name}`,
            body: "They sent a Request to Play. Say yes or no in your Inbox.",
            link: "/inbox",
          },
        );
        return created;
      },
    }),

    respondToPlayRequest: t.prismaField({
      type: "PlayRequest",
      description: "The venue's manager (or an admin): approve or decline a Request to Play.",
      args: { id: t.arg.id({ required: true }), approve: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { id, approve }, ctx) => {
        const request = await db().playRequest.findUnique({
          where: { id },
          select: {
            venueId: true,
            status: true,
            userId: true,
            artistName: true,
            venue: { select: { name: true } },
          },
        });
        if (!request) throw notFound("Request");
        await requireManagedVenue(ctx, request.venueId).catch(() => {
          throw notFound("Request");
        });
        const updated = await db().playRequest.updateMany({
          where: { id, status: "PENDING" },
          data: { status: approve ? "APPROVED" : "DECLINED", respondedAt: new Date() },
        });
        if (!updated.count) throw badInput("This request was already answered");
        const venue = request.venue.name;
        await notify(
          [request.userId],
          {
            kind: "PLAY_REQUEST",
            title: approve
              ? `${venue} said yes to ${request.artistName}`
              : `${venue} said no this time`,
            body: approve
              ? `${venue} wants to book ${request.artistName}. They'll be in touch to sort out a night.`
              : `${venue} can't book ${request.artistName} right now. Try another venue or an open slot.`,
            link: `/venue/${request.venueId}`,
          },
          { email: true },
        );
        return db().playRequest.findUniqueOrThrow({ ...query, where: { id } });
      },
    }),

    postOpenSlot: t.prismaField({
      type: "OpenSlot",
      description: `The venue's manager (or an admin): post a night you need an act for. At most ${SLOTS_PER_DAY} a day per venue.`,
      args: {
        venueId: t.arg.id({ required: true }),
        input: t.arg({ type: OpenSlotInput, required: true }),
      },
      resolve: async (query, _root, { venueId, input }, ctx) => {
        await requireManagedVenue(ctx, venueId);
        const userId = requireUserId(ctx);
        const form = parse(openSlotSchema(torontoDay()), input);
        return db().$transaction(async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "Venue" WHERE "id" = ${venueId} FOR UPDATE`;
          const today = await tx.openSlot.count({
            where: { venueId, createdAt: torontoDayRange() },
          });
          if (today >= SLOTS_PER_DAY) throw badInput(limitMessage(SLOTS_PER_DAY, "post slots"));
          return tx.openSlot.create({
            ...query,
            data: {
              venueId,
              postedById: userId,
              title: form.title,
              day: dayAsDate(form.date),
              pay: form.pay,
              description: form.description,
              genres: form.genres,
            },
          });
        });
      },
    }),

    closeOpenSlot: t.prismaField({
      type: "OpenSlot",
      description: "The venue's manager (or an admin): mark a slot filled, or cancel it.",
      args: { id: t.arg.id({ required: true }), filled: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { id, filled }, ctx) => {
        const slot = await db().openSlot.findUnique({
          where: { id },
          select: { venueId: true, title: true, venue: { select: { name: true } } },
        });
        if (!slot) throw notFound("Slot");
        await requireManagedVenue(ctx, slot.venueId).catch(() => {
          throw notFound("Slot");
        });
        const [closed, waiting] = await db().$transaction(async (tx) => [
          await tx.openSlot.update({
            ...query,
            where: { id },
            data: { status: filled ? "FILLED" : "CANCELLED" },
          }),
          await turnDownWaiting(tx, id),
        ]);
        const venue = slot.venue.name;
        await notify(
          waiting,
          {
            kind: "SLOT_APPLICATION",
            ...(filled
              ? {
                  title: `${slot.title} at ${venue} is filled`,
                  body: `${venue} went with another act this time. Keep an eye out for their next open slot.`,
                }
              : {
                  title: `${slot.title} at ${venue} was cancelled`,
                  body: `${venue} called off this open slot, so it isn't booking anyone. Keep an eye out for their next one.`,
                }),
            link: `/venue/${slot.venueId}`,
          },
          { email: true },
        );
        return closed;
      },
    }),

    reopenOpenSlot: t.prismaField({
      type: "OpenSlot",
      description:
        "The venue's manager (or an admin): put a filled slot back up, say if the band cancelled. Not once its day has passed.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const slot = await db().openSlot.findUnique({
          where: { id },
          select: { venueId: true, status: true, day: true },
        });
        if (!slot) throw notFound("Slot");
        await requireManagedVenue(ctx, slot.venueId).catch(() => {
          throw notFound("Slot");
        });
        if (slot.status !== "FILLED") throw badInput("Only a filled slot can be reopened");
        if (slot.day < dayAsDate(torontoDay())) {
          throw badInput("That slot's day has passed");
        }
        // The booked act is off it; the manager can accept them or anyone else who applied.
        const [, reopened] = await db().$transaction([
          db().slotApplication.updateMany({
            where: { slotId: id, status: "ACCEPTED" },
            data: { status: "DECLINED", respondedAt: new Date() },
          }),
          db().openSlot.update({ ...query, where: { id }, data: { status: "OPEN" } }),
        ]);
        return reopened;
      },
    }),

    applyToSlot: t.prismaField({
      type: "OpenSlot",
      description: `Apply for an open slot (once per slot; at most ${SLOT_APPLICATIONS_PER_DAY} a day).`,
      args: {
        slotId: t.arg.id({ required: true }),
        input: t.arg({ type: SlotApplicationInput, required: true }),
      },
      resolve: async (query, _root, { slotId, input }, ctx) => {
        const userId = requireUserId(ctx);
        const form = parse(slotApplicationSchema, input);
        return asPlayer(userId, "apply", async (tx) => {
          const slot = await tx.openSlot.findFirst({
            where: {
              id: slotId,
              status: "OPEN",
              day: { gte: dayAsDate(torontoDay()) },
              venue: VISIBLE_VENUE,
            },
            select: { venue: { select: { ownerId: true } } },
          });
          if (!slot) throw notFound("Slot");
          if (slot.venue.ownerId === userId) throw badInput("You manage this venue");
          const applied = await tx.slotApplication.count({ where: { slotId, userId } });
          if (applied) throw badInput("You already applied for this slot");
          const today = await tx.slotApplication.count({
            where: { userId, createdAt: torontoDayRange() },
          });
          if (today >= SLOT_APPLICATIONS_PER_DAY) {
            throw badInput(limitMessage(SLOT_APPLICATIONS_PER_DAY, "apply"));
          }
          await tx.slotApplication.create({ data: { slotId, userId, ...form } });
          const posted = await tx.openSlot.findUniqueOrThrow({
            where: { id: slotId },
            select: { title: true, venueId: true, venue: { select: { name: true } } },
          });
          const applied_ = {
            kind: "SLOT_APPLICATION" as const,
            title: `${form.artistName} applied for ${posted.title}`,
            body: `A new application for the open slot at ${posted.venue.name}.`,
            link: `/venue/${posted.venueId}/dashboard`,
          };
          if (slot.venue.ownerId) await notify([slot.venue.ownerId], applied_, { tx, email: true });
          else await notifyAdmins(applied_, { tx });
          return tx.openSlot.findUniqueOrThrow({ ...query, where: { id: slotId } });
        });
      },
    }),

    acceptSlotApplication: t.prismaField({
      type: "OpenSlot",
      description:
        "The venue's manager (or an admin): book the act that applied. Fills the slot and turns the other applicants down.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const application = await db().slotApplication.findUnique({
          where: { id },
          select: { slotId: true, slot: { select: { venueId: true } } },
        });
        if (!application) throw notFound("Application");
        const { slotId } = application;
        await requireManagedVenue(ctx, application.slot.venueId).catch(() => {
          throw notFound("Application");
        });
        const { picked, turnedDown, slot } = await db().$transaction(async (tx) => {
          // One answer per slot, even if two managers' tabs click Accept at once.
          await tx.$queryRaw`SELECT "id" FROM "OpenSlot" WHERE "id" = ${slotId} FOR UPDATE`;
          const slot = await tx.openSlot.findUniqueOrThrow({
            where: { id: slotId },
            select: {
              title: true,
              day: true,
              status: true,
              venueId: true,
              venue: { select: { name: true } },
            },
          });
          if (slot.status !== "OPEN") throw badInput("This slot isn't open any more");
          if (slot.day < dayAsDate(torontoDay())) throw badInput("That slot's day has passed");
          const respondedAt = new Date();
          const picked = await tx.slotApplication.update({
            where: { id },
            data: { status: "ACCEPTED", respondedAt },
            select: { userId: true, artistName: true },
          });
          const turnedDown = await turnDownWaiting(tx, slotId, id);
          await tx.openSlot.update({ where: { id: slotId }, data: { status: "FILLED" } });
          return { picked, turnedDown, slot };
        });
        const venue = slot.venue.name;
        const day = showDay(torontoTime(dayText(slot.day), "12:00"), { comma: true });
        await notify(
          [picked.userId],
          {
            kind: "SLOT_APPLICATION",
            title: `${venue} picked ${picked.artistName} for ${slot.title}`,
            body: `You're booked for ${day}. ${venue} will be in touch with the details.`,
            link: `/venue/${slot.venueId}`,
          },
          { email: true },
        );
        await notify(
          turnedDown,
          {
            kind: "SLOT_APPLICATION",
            title: `${slot.title} at ${venue} is filled`,
            body: `${venue} went with another act this time. Keep an eye out for their next open slot.`,
            link: `/venue/${slot.venueId}`,
          },
          { email: true },
        );
        return db().openSlot.findUniqueOrThrow({ ...query, where: { id: slotId } });
      },
    }),

    declineSlotApplication: t.prismaField({
      type: "OpenSlot",
      description:
        "The venue's manager (or an admin): turn down one act that applied. The slot stays open.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const application = await db().slotApplication.findUnique({
          where: { id },
          select: {
            slotId: true,
            userId: true,
            artistName: true,
            slot: {
              select: {
                venueId: true,
                title: true,
                status: true,
                venue: { select: { name: true } },
              },
            },
          },
        });
        if (!application) throw notFound("Application");
        const { slot } = application;
        await requireManagedVenue(ctx, slot.venueId).catch(() => {
          throw notFound("Application");
        });
        if (slot.status !== "OPEN") throw badInput("This slot isn't open any more");
        const updated = await db().slotApplication.updateMany({
          where: { id, status: "PENDING" },
          data: { status: "DECLINED", respondedAt: new Date() },
        });
        if (!updated.count) throw badInput("This application was already answered");
        const venue = slot.venue.name;
        await notify(
          [application.userId],
          {
            kind: "SLOT_APPLICATION",
            title: `${venue} passed on ${application.artistName} for ${slot.title}`,
            body: `${venue} can't book ${application.artistName} for this one. Try another open slot.`,
            link: `/venue/${slot.venueId}`,
          },
          { email: true },
        );
        return db().openSlot.findUniqueOrThrow({ ...query, where: { id: application.slotId } });
      },
    }),

    approveEvent: t.prismaField({
      type: "Event",
      description: "Admins: let a player's waiting show be listed.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        await requireAdmin(ctx);
        const waiting = await db().event.findFirst({
          where: { id, status: "PENDING" },
          select: { venueId: true, venue: { select: { venueType: true } } },
        });
        if (isOneOff(waiting?.venue.venueType)) throw badInput(ONE_OFF_HOST_ONLY);
        const updated = await db().event.updateMany({
          where: { id, status: "PENDING" },
          data: { status: "ACTIVE", approvedVenueId: waiting?.venueId },
        });
        if (!waiting || !updated.count) throw badInput("This show isn't waiting for approval");
        return db().event.findUniqueOrThrow({ ...query, where: { id } });
      },
    }),
  }));
}

type Submission = Prisma.VenueSubmissionGetPayload<object>;

/**
 * An approved pop-up or house show: its spot (a new one, or the host's last spot when they
 * reused it), run by whoever posted it, and one live show per day. Shows over several days share
 * a series id (the submission's), so "Going to every day" and the day tabs find each other.
 */
async function approveOneOff(tx: Tx, s: Submission) {
  // House shows go on the map at the neighbourhood, not the house.
  const house = s.venueType === "house_show";
  const lastSpot = s.reuseVenueId
    ? await tx.venue.findFirst({
        where: { id: s.reuseVenueId, ownerId: s.submittedById },
        select: { id: true },
      })
    : null;
  const venueId =
    lastSpot?.id ??
    (
      await tx.venue.create({
        data: {
          id: `user-${s.id}`,
          name: s.name,
          latitude: house ? neighbourhoodPin(s.latitude) : s.latitude,
          longitude: house ? neighbourhoodPin(s.longitude) : s.longitude,
          address: s.address,
          venueType: s.venueType,
          phone: s.phone,
          website: s.website,
          instagram: s.instagram,
          source: "USER",
          ownerId: s.submittedById,
        },
        select: { id: true },
      })
    ).id;
  const reused = lastSpot !== null;
  if (!s.eventDate || !s.startTime || !s.endTime) return { venueId, firstEventId: null, reused };

  const days = showDays(dayText(s.eventDate), s.endDate && dayText(s.endDate));
  const lineup = parseLineup(s.lineup);
  const priceCents = s.admission === "COVER" ? s.coverCents : s.admission === "PWYC" ? null : 0;
  let firstEventId: string | null = null;
  for (const [i, day] of days.entries()) {
    const bands = bandListOn(lineup, day);
    const startsAt = torontoTime(day, s.startTime);
    const endsAt = torontoTime(s.endTime > s.startTime ? day : addDay(day, 1), s.endTime);
    const event = await tx.event.create({
      data: {
        source: "USER",
        status: "ACTIVE",
        venueId,
        approvedVenueId: venueId,
        createdById: s.submittedById,
        title: s.name,
        artistName: bands[0] ?? s.name,
        bands,
        description: s.description,
        startsAt,
        endsAt,
        genres: s.genre ? [s.genre] : [],
        priceMinCents: priceCents,
        priceMaxCents: priceCents,
        pwyc: s.admission === "PWYC",
        ageLimit: s.ageLimit,
        capacity: s.capacity,
        rainPlan: s.rainPlan,
        rainNote: s.rainNote,
        access: (s.access ?? undefined) as Prisma.InputJsonValue | undefined,
        seriesId: days.length > 1 ? s.id : null,
        showCode: i === 0 ? s.showCode : null,
        directions: s.directions,
      },
      select: { id: true },
    });
    firstEventId ??= event.id;
  }
  return { venueId, firstEventId, reused };
}
