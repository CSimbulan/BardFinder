import { db } from "../db/client";
import { sendEmail, supportEmailMessage } from "../email";
import { configuredSiteUrl, supportEmails } from "../env";
import { notify } from "../notify";
import { hitLimit } from "../rate-limit";
import { isAdmin, requireAdmin } from "./access";
import type { Builder } from "./builder";
import type { Context } from "./context";
import { badInput, notFound, requireUserId } from "./errors";
import type { addInboxSchema } from "./inbox";
import type { addSocialSchema } from "./social";

// Support requests: a player asks BardFinder to look at something ("An admin took my venue off
// me", or anything from Settings → Contact BardFinder). Admins answer in their Inbox, in stages
// (Looking Into It, then Resolved or Declined); the support addresses get an email of each new
// one, and the player gets a notice (and an email) each time its status changes.

/** New requests a player can send a day. */
export const SUPPORT_REQUESTS_PER_DAY = 5;
/** Requests a player can have waiting at once. */
export const SUPPORT_REQUESTS_OPEN_MAX = 3;
export const SUPPORT_MESSAGE_MAX = 1000;
export const SUPPORT_NOTE_MAX = 500;

const WAITING = ["OPEN", "LOOKING"] as const;
const DAY_MS = 24 * 60 * 60_000;

/** Emails a new request to the support addresses; logs, never throws. */
async function emailSupport(requestId: string) {
  try {
    const to = supportEmails();
    if (!to.length) return;
    const request = await db().supportRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: {
        venue: { select: { name: true } },
        user: {
          select: {
            username: true,
            email: true,
            emailVerifiedAt: true,
            profile: { select: { playerName: true } },
          },
        },
      },
    });
    const who = request.user.profile?.playerName || request.user.username;
    const subject =
      request.kind === "VENUE_REMOVED"
        ? `Review request: ${who} lost ${request.venue?.name ?? "a venue"}`
        : `Support request from ${who}`;
    const lines = [
      `Player: ${who} (username ${request.user.username}, ${request.user.email})`,
      ...(request.venue ? [`Venue: ${request.venue.name}`] : []),
      "",
      request.message,
    ];
    const site = configuredSiteUrl() ?? "http://localhost:3000";
    const replyTo = request.user.emailVerifiedAt ? request.user.email : null;
    await Promise.all(
      to.map((address) =>
        sendEmail(supportEmailMessage(address, { subject, lines, url: `${site}/inbox`, replyTo })),
      ),
    );
  } catch (err) {
    console.error(`[support] couldn't email a support request: ${String(err)}`);
  }
}

export function addSupportSchema(
  builder: Builder,
  { Player }: ReturnType<typeof addSocialSchema>,
  { AccountRef }: ReturnType<typeof addInboxSchema>,
) {
  const SupportRequestKind = builder.enumType("SupportRequestKind", {
    values: {
      VENUE_REMOVED: { description: "An admin took a venue off them; they ask to have it back." },
      GENERAL: { description: "Anything else." },
    } as const,
  });
  const SupportRequestStatus = builder.enumType("SupportRequestStatus", {
    values: {
      OPEN: { description: "Sent; no admin has looked yet." },
      LOOKING: { description: "An admin is looking into it." },
      RESOLVED: {},
      DECLINED: {},
    } as const,
  });

  const mineOrAdmin = async (ctx: Context, userId: string) =>
    ctx.userId === userId || (await isAdmin(ctx));

  builder.prismaObject("SupportRequest", {
    description: "A player asking BardFinder to look at something. Its sender and admins only.",
    fields: (t) => ({
      id: t.exposeID("id"),
      kind: t.expose("kind", { type: SupportRequestKind }),
      status: t.expose("status", { type: SupportRequestStatus }),
      message: t.exposeString("message"),
      adminNote: t.exposeString("adminNote", {
        nullable: true,
        description: "The admin's answer.",
      }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      updatedAt: t.expose("updatedAt", { type: "DateTime" }),
      venue: t.relation("venue", { nullable: true }),
      from: t.field({
        type: Player,
        nullable: true,
        description: "Who sent it.",
        resolve: async (r, _args, ctx) =>
          (await mineOrAdmin(ctx, r.userId))
            ? db().profile.findUnique({ where: { userId: r.userId } })
            : null,
      }),
      fromAccount: t.field({
        type: AccountRef,
        nullable: true,
        description: "Who sent it, by sign-in details. Admins only.",
        resolve: async (r, _args, ctx) =>
          (await isAdmin(ctx))
            ? db().user.findUnique({
                where: { id: r.userId },
                select: { username: true, email: true, lastActiveAt: true },
              })
            : null,
      }),
    }),
  });

  builder.queryFields((t) => ({
    mySupportRequests: t.prismaField({
      type: ["SupportRequest"],
      description: "The signed-in player's support requests, newest first (at most 20).",
      resolve: (query, _root, _args, ctx) =>
        db().supportRequest.findMany({
          ...query,
          where: { userId: requireUserId(ctx) },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
    }),
    supportRequests: t.prismaField({
      type: ["SupportRequest"],
      description:
        "Admins: support requests still waiting (open or being looked into), oldest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().supportRequest.findMany({
          ...query,
          where: { status: { in: [...WAITING] } },
          orderBy: { createdAt: "asc" },
        });
      },
    }),
  }));

  builder.mutationFields((t) => ({
    sendSupportRequest: t.prismaField({
      type: "SupportRequest",
      description: `Ask BardFinder to look at something. Admins see it in their Inbox and the support addresses get an email. At most ${SUPPORT_REQUESTS_PER_DAY} a day and ${SUPPORT_REQUESTS_OPEN_MAX} waiting at once.`,
      args: {
        kind: t.arg({ type: SupportRequestKind, required: true }),
        venueId: t.arg.id({ description: "VENUE_REMOVED: the venue they lost." }),
        message: t.arg.string({ required: true }),
      },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        const message = args.message.trim();
        if (message.length < 5) throw badInput("Tell us a little about what happened");
        if (message.length > SUPPORT_MESSAGE_MAX) {
          throw badInput(`Keep it under ${SUPPORT_MESSAGE_MAX} characters`);
        }
        let venueId: string | null = null;
        if (args.kind === "VENUE_REMOVED") {
          if (!args.venueId) throw badInput("Which venue is it about?");
          const venue = await db().venue.findUnique({
            where: { id: String(args.venueId) },
            select: { id: true, ownerId: true },
          });
          if (!venue) throw notFound("Venue");
          if (venue.ownerId === userId) throw badInput("You run this venue already");
          venueId = venue.id;
          const asked = await db().supportRequest.count({
            where: { userId, venueId, status: { in: [...WAITING] } },
          });
          if (asked)
            throw badInput("You already asked about this venue. We'll answer in your Inbox.");
        }
        const waiting = await db().supportRequest.count({
          where: { userId, status: { in: [...WAITING] } },
        });
        if (waiting >= SUPPORT_REQUESTS_OPEN_MAX) {
          throw badInput(
            `You have ${SUPPORT_REQUESTS_OPEN_MAX} requests waiting. We'll answer those first.`,
          );
        }
        if (await hitLimit(`support:${userId}`, SUPPORT_REQUESTS_PER_DAY, DAY_MS)) {
          throw badInput(`You can send up to ${SUPPORT_REQUESTS_PER_DAY} requests a day`);
        }
        const created = await db().supportRequest.create({
          data: { userId, kind: args.kind, venueId, message },
        });
        await notify([userId], {
          kind: "SUPPORT",
          title: "We got your request",
          body: "An admin will look at it soon. You'll hear back here.",
          link: "/help",
        });
        void emailSupport(created.id);
        return db().supportRequest.findUniqueOrThrow({ ...query, where: { id: created.id } });
      },
    }),

    answerSupportRequest: t.prismaField({
      type: "SupportRequest",
      description:
        "Admins: move a request along: LOOKING (looking into it), RESOLVED or DECLINED. The player gets a notice and an email. giveVenueBack (VENUE_REMOVED, resolving) makes them the venue's manager again.",
      args: {
        id: t.arg.id({ required: true }),
        status: t.arg({ type: SupportRequestStatus, required: true }),
        note: t.arg.string({ description: "What to tell the player." }),
        giveVenueBack: t.arg.boolean(),
      },
      resolve: async (query, _root, { id, status, note, giveVenueBack }, ctx) => {
        const adminId = await requireAdmin(ctx);
        if (status === "OPEN") throw badInput("Choose Looking Into It, Resolved or Declined");
        const adminNote = note?.trim().slice(0, SUPPORT_NOTE_MAX) || null;
        return db().$transaction(async (tx) => {
          const [locked] = await tx.$queryRaw<{ status: string }[]>`
            SELECT "status" FROM "SupportRequest" WHERE "id" = ${String(id)} FOR UPDATE`;
          if (!locked) throw notFound("Request");
          if (locked.status === "RESOLVED" || locked.status === "DECLINED") {
            throw badInput("This request is already closed");
          }
          const request = await tx.supportRequest.findUniqueOrThrow({
            where: { id: String(id) },
            include: { venue: { select: { id: true, name: true, ownerId: true } } },
          });
          let venueBack = false;
          if (giveVenueBack) {
            if (status !== "RESOLVED" || request.kind !== "VENUE_REMOVED" || !request.venue) {
              throw badInput("Only a resolved venue request can give a venue back");
            }
            await tx.$queryRaw`SELECT "id" FROM "Venue" WHERE "id" = ${request.venue.id} FOR UPDATE`;
            const venue = await tx.venue.findUniqueOrThrow({
              where: { id: request.venue.id },
              select: { ownerId: true },
            });
            if (venue.ownerId && venue.ownerId !== request.userId) {
              throw badInput(
                `Someone else runs ${request.venue.name} now. Change its manager on the Admin page first.`,
              );
            }
            await tx.venue.update({
              where: { id: request.venue.id },
              data: { ownerId: request.userId },
            });
            await tx.venueManagerInvite.deleteMany({
              where: { venueId: request.venue.id, status: "PENDING" },
            });
            venueBack = true;
          }
          const closing = status !== "LOOKING";
          await tx.supportRequest.update({
            where: { id: request.id },
            data: {
              status,
              adminNote: adminNote ?? request.adminNote,
              handledById: adminId,
              closedAt: closing ? new Date() : null,
            },
          });
          const venueName = request.venue?.name;
          const notice =
            status === "LOOKING"
              ? {
                  title: "We're looking into your request",
                  body: adminNote ?? "An admin is on it. We'll let you know here.",
                }
              : status === "RESOLVED"
                ? {
                    title: venueBack ? `You run ${venueName} again` : "Your request is resolved",
                    body:
                      adminNote ??
                      (venueBack
                        ? `${venueName} is back on your account.`
                        : "An admin sorted it out. Thanks for letting us know."),
                  }
                : {
                    title: "We couldn't help with your request",
                    body: adminNote ?? "An admin looked at it and can't change this.",
                  };
          await notify(
            [request.userId],
            {
              kind: venueBack ? "VENUE_MANAGER" : "SUPPORT",
              ...notice,
              link: venueBack ? `/venue/${request.venue!.id}` : "/help",
            },
            { tx, email: true },
          );
          return tx.supportRequest.findUniqueOrThrow({ ...query, where: { id: request.id } });
        });
      },
    }),
  }));
}
