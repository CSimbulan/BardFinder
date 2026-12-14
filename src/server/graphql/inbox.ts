import { db } from "../db/client";
import { showRequestsFor } from "../events/access";
import { notify } from "../notify";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import { venueTakenOver } from "../venues/removal";
import { isAdmin, requireAdmin } from "./access";
import type { Builder } from "./builder";
import type { Context } from "./context";
import { badInput, notFound, requireUserId } from "./errors";
import type { addSocialSchema } from "./social";

// Each player's Inbox: notices (a show they're going to changed, a request was answered) and
// requests waiting for their answer (an admin asking them to run a venue). Also who runs a
// venue: shown on the venue page, and set by admins only through a request the player accepts.

/** How many notices the Inbox shows, newest first. */
export const INBOX_SIZE = 50;

/** The account behind a username or an email, for admins picking a venue's manager. */
async function findAccount(who: string) {
  const text = who.trim();
  if (!text) throw badInput("Enter their username or account email");
  const user = await db().user.findUnique({
    where: text.includes("@") ? { email: text.toLowerCase() } : { usernameKey: text.toLowerCase() },
    select: { id: true },
  });
  if (!user) throw badInput("No account has that username or email");
  return user.id;
}

/** Lineup slots still worth answering: on upcoming shows that are on or waiting for a venue. */
const OPEN_SHOW = () => ({
  status: { in: ["ACTIVE" as const, "PENDING" as const] },
  startsAt: { gte: torontoDayRange().gte },
});

/** Bands invited to play, waiting for the band's owner (the player). */
const lineupInvitesFor = (userId: string) => ({
  status: "INVITED" as const,
  artist: { userId, hidden: false },
  event: OPEN_SHOW(),
});

/**
 * Bands asking to join shows the player made or whose venue they run. Admins also answer for
 * shows nobody else runs (the organiser deleted their account and the venue has no manager).
 */
export const lineupRequestsFor = (userId: string, admin: boolean) => ({
  status: "REQUESTED" as const,
  artist: { hidden: false },
  event: {
    ...OPEN_SHOW(),
    OR: [
      { createdById: userId },
      { venue: { ownerId: userId } },
      ...(admin ? [{ createdById: null, venue: { ownerId: null } }] : []),
    ],
  },
});

/**
 * Requests to Play waiting at venues the player runs; admins answer for venues nobody runs.
 * Only venues still on the map.
 */
export const playRequestsFor = (userId: string, admin: boolean) => ({
  status: "PENDING" as const,
  venue: {
    ...VISIBLE_VENUE,
    OR: [{ ownerId: userId }, ...(admin ? [{ ownerId: null }] : [])],
  },
});

const venueName = async (venueId: string) =>
  (await db().venue.findUnique({ where: { id: venueId }, select: { name: true } }))?.name ??
  "a venue";

export function addInboxSchema(builder: Builder, { Player }: ReturnType<typeof addSocialSchema>) {
  builder.prismaObject("Notification", {
    description: "A notice in the signed-in player's Inbox.",
    fields: (t) => ({
      id: t.exposeID("id"),
      kind: t.exposeString("kind"),
      title: t.exposeString("title"),
      body: t.exposeString("body"),
      link: t.exposeString("link", { nullable: true }),
      read: t.boolean({ resolve: (n) => n.readAt !== null }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
    }),
  });

  const AccountRef = builder
    .objectRef<{ username: string; email: string; lastActiveAt: Date | null }>("AdminAccount")
    .implement({
      description: "A player's sign-in details. Admins only.",
      fields: (t) => ({
        username: t.exposeString("username"),
        email: t.exposeString("email"),
        lastActiveAt: t.expose("lastActiveAt", {
          type: "DateTime",
          nullable: true,
          description:
            "When they last opened the app (to the hour), or null if not since it was tracked.",
        }),
      }),
    });

  const accountOf = async (ctx: Context, userId: string | null) =>
    userId && (await isAdmin(ctx))
      ? db().user.findUnique({
          where: { id: userId },
          select: { username: true, email: true, lastActiveAt: true },
        })
      : null;

  const playerOf = (userId: string | null) =>
    userId ? db().profile.findUnique({ where: { userId } }) : null;

  builder.prismaObject("VenueManagerInvite", {
    description: "A request to run a venue, waiting for the player's answer.",
    fields: (t) => ({
      id: t.exposeID("id"),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      venue: t.relation("venue"),
      to: t.field({
        type: Player,
        nullable: true,
        description: "Who was asked.",
        resolve: (invite) => playerOf(invite.userId),
      }),
      toAccount: t.field({
        type: AccountRef,
        nullable: true,
        description: "Who was asked, by sign-in details. Admins only.",
        resolve: (invite, _args, ctx) => accountOf(ctx, invite.userId),
      }),
    }),
  });

  builder.prismaObjectFields("Event", (t) => ({
    organiser: t.field({
      type: Player,
      nullable: true,
      description: "The player who made this show (null for imported shows).",
      resolve: (event) => playerOf(event.createdById),
    }),
  }));

  builder.prismaObjectFields("Venue", (t) => ({
    owner: t.field({
      type: Player,
      nullable: true,
      description: "The player who runs this venue on BardFinder, if anyone does.",
      resolve: (venue) => playerOf(venue.ownerId),
    }),
    ownerAccount: t.field({
      type: AccountRef,
      nullable: true,
      description: "The owner's sign-in details. Admins only (null for everyone else).",
      resolve: (venue, _args, ctx) => accountOf(ctx, venue.ownerId),
    }),
    pendingManagerInvite: t.prismaField({
      type: "VenueManagerInvite",
      nullable: true,
      description: "The request to run this venue waiting for an answer. Admins only.",
      resolve: async (query, venue, _args, ctx) =>
        (await isAdmin(ctx))
          ? db().venueManagerInvite.findFirst({
              ...query,
              where: { venueId: venue.id, status: "PENDING" },
            })
          : null,
    }),
  }));

  builder.queryFields((t) => ({
    notifications: t.prismaField({
      type: ["Notification"],
      description: `The signed-in player's notices, newest first (at most ${INBOX_SIZE}).`,
      resolve: (query, _root, _args, ctx) =>
        db().notification.findMany({
          ...query,
          where: { userId: requireUserId(ctx) },
          orderBy: { createdAt: "desc" },
          take: INBOX_SIZE,
        }),
    }),
    venueManagerInvites: t.prismaField({
      type: ["VenueManagerInvite"],
      description: "Requests to run a venue waiting for the signed-in player's answer.",
      resolve: (query, _root, _args, ctx) =>
        db().venueManagerInvite.findMany({
          ...query,
          where: { userId: requireUserId(ctx), status: "PENDING" },
          orderBy: { createdAt: "desc" },
        }),
    }),
    myLineupInvites: t.prismaField({
      type: ["LineupSlot"],
      description: "Shows inviting the signed-in player's band to play, waiting for an answer.",
      resolve: (query, _root, _args, ctx) =>
        db().lineupSlot.findMany({
          ...query,
          where: lineupInvitesFor(requireUserId(ctx)),
          orderBy: { createdAt: "asc" },
        }),
    }),
    myLineupRequests: t.prismaField({
      type: ["LineupSlot"],
      description:
        "Bands asking to join shows the signed-in player made or whose venue they run, waiting for an answer.",
      resolve: async (query, _root, _args, ctx) =>
        db().lineupSlot.findMany({
          ...query,
          where: lineupRequestsFor(requireUserId(ctx), await isAdmin(ctx)),
          orderBy: { createdAt: "asc" },
        }),
    }),
    myVenuePlayRequests: t.prismaField({
      type: ["PlayRequest"],
      description:
        "Requests to Play waiting at venues the signed-in player runs (admins: and venues nobody runs), oldest first.",
      resolve: async (query, _root, _args, ctx) =>
        db().playRequest.findMany({
          ...query,
          where: playRequestsFor(requireUserId(ctx), await isAdmin(ctx)),
          orderBy: { createdAt: "asc" },
          take: INBOX_SIZE,
        }),
    }),
    latestNotice: t.prismaField({
      type: "Notification",
      nullable: true,
      description:
        "The signed-in player's newest unread notice, for the pop-up while the app is open. Not level-ups: the check-in or quest that earned one already shows it.",
      resolve: (query, _root, _args, ctx) =>
        ctx.userId
          ? db().notification.findFirst({
              ...query,
              where: { userId: ctx.userId, readAt: null, kind: { not: "LEVEL_UP" } },
              orderBy: { createdAt: "desc" },
            })
          : null,
    }),
    inboxUnread: t.int({
      description: "Unread notices plus every request waiting for an answer: the Inbox badge.",
      resolve: async (_root, _args, ctx) => {
        const userId = ctx.userId;
        if (!userId) return 0;
        const admin = await isAdmin(ctx);
        const counts = await Promise.all([
          db().notification.count({ where: { userId, readAt: null } }),
          db().venueManagerInvite.count({ where: { userId, status: "PENDING" } }),
          db().event.count({ where: showRequestsFor(userId, admin) }),
          db().lineupSlot.count({ where: lineupInvitesFor(userId) }),
          db().lineupSlot.count({ where: lineupRequestsFor(userId, admin) }),
          db().friendship.count({ where: { addresseeId: userId, status: "PENDING" } }),
          db().playRequest.count({ where: playRequestsFor(userId, admin) }),
          admin ? db().supportRequest.count({ where: { status: "OPEN" } }) : 0,
        ]);
        return counts.reduce((a, b) => a + b, 0);
      },
    }),
    adminVenueOwners: t.prismaField({
      type: ["Venue"],
      description:
        "Admins: venues matching the search (2+ letters), or, with no search, every venue with a manager or a waiting request.",
      args: { search: t.arg.string() },
      resolve: async (query, _root, { search }, ctx) => {
        await requireAdmin(ctx);
        const text = search?.trim() ?? "";
        return db().venue.findMany({
          ...query,
          where:
            text.length >= 2
              ? { name: { contains: text, mode: "insensitive" } }
              : {
                  OR: [
                    { ownerId: { not: null } },
                    { managerInvites: { some: { status: "PENDING" } } },
                  ],
                },
          orderBy: { name: "asc" },
          take: text.length >= 2 ? 20 : 200,
        });
      },
    }),
  }));

  builder.mutationFields((t) => ({
    markInboxRead: t.int({
      description: "Mark every notice read. Returns how many were unread.",
      resolve: async (_root, _args, ctx) =>
        (
          await db().notification.updateMany({
            where: { userId: requireUserId(ctx), readAt: null },
            data: { readAt: new Date() },
          })
        ).count,
    }),

    inviteVenueManager: t.prismaField({
      type: "Venue",
      description:
        "Admins: ask a player (by username or account email) to run the venue. It goes to their Inbox; they become its manager when they accept. Replaces any request still waiting.",
      args: { venueId: t.arg.id({ required: true }), who: t.arg.string({ required: true }) },
      resolve: async (query, _root, { venueId, who }, ctx) => {
        const adminId = await requireAdmin(ctx);
        const venue = await db().venue.findUnique({
          where: { id: venueId },
          select: { id: true, ownerId: true },
        });
        if (!venue) throw notFound("Venue");
        const userId = await findAccount(who);
        if (venue.ownerId === userId) throw badInput("They already run this venue");
        await db().$transaction([
          db().venueManagerInvite.deleteMany({ where: { venueId, status: "PENDING" } }),
          db().venueManagerInvite.create({ data: { venueId, userId, invitedById: adminId } }),
        ]);
        return db().venue.findUniqueOrThrow({ ...query, where: { id: venueId } });
      },
    }),

    cancelVenueManagerInvite: t.prismaField({
      type: "Venue",
      description: "Admins: take back the request to run this venue.",
      args: { venueId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { venueId }, ctx) => {
        await requireAdmin(ctx);
        await db().venueManagerInvite.deleteMany({ where: { venueId, status: "PENDING" } });
        const venue = await db().venue.findUnique({ ...query, where: { id: venueId } });
        if (!venue) throw notFound("Venue");
        return venue;
      },
    }),

    removeVenueManager: t.prismaField({
      type: "Venue",
      description: "Admins: take the venue away from its manager (they get a notice).",
      args: { venueId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { venueId }, ctx) => {
        await requireAdmin(ctx);
        const venue = await db().venue.findUnique({
          where: { id: venueId },
          select: { ownerId: true, name: true },
        });
        if (!venue) throw notFound("Venue");
        return db().$transaction(async (tx) => {
          if (venue.ownerId) {
            await notify(
              [venue.ownerId],
              {
                kind: "VENUE_MANAGER",
                title: `You no longer run ${venue.name}`,
                body: `An admin took ${venue.name} off your account. Think that's a mistake? Tap to ask for a review.`,
                link: `/help?venue=${encodeURIComponent(venueId)}`,
              },
              { tx },
            );
          }
          return tx.venue.update({ ...query, where: { id: venueId }, data: { ownerId: null } });
        });
      },
    }),

    respondToVenueManagerInvite: t.prismaField({
      type: "VenueManagerInvite",
      description:
        "Accept or decline a request to run a venue. Accepting makes you its manager (replacing anyone before).",
      args: { id: t.arg.id({ required: true }), accept: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { id, accept }, ctx) => {
        const userId = requireUserId(ctx);
        const invite = await db().venueManagerInvite.findFirst({
          where: { id, userId, status: "PENDING" },
        });
        if (!invite) throw notFound("Request");
        const name = await venueName(invite.venueId);
        const me = await db().profile.findUnique({
          where: { userId },
          select: { playerName: true },
        });
        const who = me?.playerName || "The player";
        return db().$transaction(async (tx) => {
          const answered = await tx.venueManagerInvite.updateMany({
            where: { id, status: "PENDING" },
            data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() },
          });
          if (answered.count !== 1) throw notFound("Request");
          if (accept) {
            const before = await tx.venue.findUniqueOrThrow({
              where: { id: invite.venueId },
              select: { ownerId: true },
            });
            await tx.venue.update({ where: { id: invite.venueId }, data: { ownerId: userId } });
            await venueTakenOver(tx, invite.venueId);
            if (before.ownerId && before.ownerId !== userId) {
              await notify(
                [before.ownerId],
                {
                  kind: "VENUE_MANAGER",
                  title: `${name} has a new manager`,
                  body: `${who} runs ${name} on BardFinder now.`,
                  link: `/venue/${invite.venueId}`,
                },
                { tx },
              );
            }
          }
          if (invite.invitedById) {
            await notify(
              [invite.invitedById],
              {
                kind: "VENUE_MANAGER",
                title: accept ? `${who} runs ${name} now` : `${who} said no to ${name}`,
                body: accept
                  ? `${who} accepted the request to run ${name}.`
                  : `${who} declined the request to run ${name}.`,
                link: `/venue/${invite.venueId}`,
              },
              { tx },
            );
          }
          return tx.venueManagerInvite.findUniqueOrThrow({ ...query, where: { id } });
        });
      },
    }),
  }));

  return { AccountRef };
}
