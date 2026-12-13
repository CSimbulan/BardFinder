import type { ShowReport } from "../../generated/prisma/client";
import { type HostRecord, RATING_DAYS, REPORT_REASONS } from "../../lib/hosting";
import { isOneOff } from "../../lib/one-offs";
import { db } from "../db/client";
import { hostRecordFor } from "../hosting";
import { notify, notifyAdmins } from "../notify";
import { hitLimit } from "../rate-limit";
import type { Builder } from "./builder";
import { requireAdmin } from "./access";
import { badInput, notFound, requireUserId } from "./errors";

// Hosting: show links, the host's record and stamp, reports and thumbs up/down, and the admin
// side (reviewing reports, giving the Approved Host stamp). The rules are in src/lib/hosting.ts.

const DAY_MS = 24 * 60 * 60_000;
/** Reports a player can send a day. */
const REPORTS_PER_DAY = 5;

export function addHostingSchema(builder: Builder) {
  const HostLevel = builder.enumType("HostLevel", {
    values: {
      NEW: { description: "An admin checks each show first." },
      TRUSTED: { description: "Shows go live right away (private)." },
      APPROVED: { description: "Approved Host: the public stamp." },
    } as const,
  });

  const HostRecordRef = builder.objectRef<HostRecord>("HostRecord").implement({
    description: "Where a player stands as a host of pop-ups and house shows.",
    fields: (t) => ({
      level: t.field({ type: HostLevel, resolve: (r) => r.level }),
      goodShows: t.exposeInt("goodShows", {
        description: "Shows that happened with 5+ people checked in and no upheld report.",
      }),
      people: t.exposeInt("people", { description: "People checked in across good shows." }),
      ups: t.exposeInt("ups"),
      downs: t.exposeInt("downs"),
      readyForStamp: t.exposeBoolean("readyForStamp"),
    }),
  });

  type Host = { id: string; name: string; approved: boolean };
  const HostRef = builder.objectRef<Host>("Host").implement({
    description: "Who runs a pop-up or house show.",
    fields: (t) => ({
      id: t.exposeID("id"),
      name: t.exposeString("name"),
      approved: t.exposeBoolean("approved", { description: "Has the Approved Host stamp." }),
    }),
  });

  builder.prismaObject("ShowReport", {
    description: "Someone flagged a show. Admins only.",
    fields: (t) => ({
      id: t.exposeID("id"),
      reason: t.exposeString("reason"),
      note: t.exposeString("note", { nullable: true }),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      event: t.relation("event"),
      reporterName: t.string({
        resolve: async (r) =>
          (
            await db().profile.findUnique({
              where: { userId: r.userId },
              select: { playerName: true },
            })
          )?.playerName ?? "A player",
      }),
    }),
  });

  builder.prismaObjectFields("VenueSubmission", (t) => ({
    showCode: t.exposeString("showCode", {
      nullable: true,
      description: "The show's short link code (pop-ups and house shows).",
    }),
  }));

  builder.prismaObjectFields("Profile", (t) => ({
    approvedHost: t.boolean({
      description: "Has the Approved Host stamp.",
      resolve: (p) => p.approvedHostAt !== null,
    }),
  }));

  builder.prismaObjectFields("Event", (t) => ({
    showCode: t.string({
      nullable: true,
      description: "The show's short link code; for a show over several days, the first day's.",
      select: { seriesId: true },
      resolve: async (e) => {
        if (e.showCode || !e.seriesId) return e.showCode;
        const first = await db().event.findFirst({
          where: { seriesId: e.seriesId, showCode: { not: null } },
          select: { showCode: true },
        });
        return first?.showCode ?? null;
      },
    }),
    host: t.field({
      type: HostRef,
      nullable: true,
      description: "Who runs it, for pop-ups and house shows; null for other shows.",
      select: {
        venue: { select: { venueType: true } },
        createdBy: {
          select: {
            id: true,
            deleteAfter: true,
            profile: { select: { playerName: true, approvedHostAt: true } },
          },
        },
      },
      // A deleted host (inside their 30 days) shows as no host, as after the real deletion.
      resolve: (e) =>
        isOneOff(e.venue.venueType) && e.createdBy && !e.createdBy.deleteAfter
          ? {
              id: e.createdBy.id,
              name: e.createdBy.profile?.playerName ?? "A host",
              approved: !!e.createdBy.profile?.approvedHostAt,
            }
          : null,
    }),
    canRate: t.boolean({
      description: `Whether the signed-in player can give it a thumbs up or down: they checked in, and it started in the last ${RATING_DAYS} days.`,
      resolve: async (e, _args, ctx) => {
        if (!ctx.userId || e.status !== "ACTIVE") return false;
        const age = Date.now() - e.startsAt.getTime();
        if (age < 0 || age > RATING_DAYS * DAY_MS) return false;
        return !!(await db().checkIn.findFirst({
          where: { eventId: e.id, userId: ctx.userId },
          select: { id: true },
        }));
      },
    }),
    myRating: t.boolean({
      nullable: true,
      description: "The signed-in player's thumbs up (true) or down (false); null if none.",
      resolve: async (e, _args, ctx) =>
        ctx.userId
          ? ((
              await db().showRating.findUnique({
                where: { eventId_userId: { eventId: e.id, userId: ctx.userId } },
              })
            )?.up ?? null)
          : null,
    }),
    reportedByMe: t.boolean({
      resolve: async (e, _args, ctx) =>
        !!ctx.userId &&
        !!(await db().showReport.findUnique({
          where: { eventId_userId: { eventId: e.id, userId: ctx.userId } },
          select: { id: true },
        })),
    }),
  }));

  builder.queryFields((t) => ({
    myHostRecord: t.field({
      type: HostRecordRef,
      description: "The signed-in player's record as a host.",
      resolve: (_root, _args, ctx) => hostRecordFor(db(), requireUserId(ctx)),
    }),
    pendingShowReports: t.prismaField({
      type: ["ShowReport"],
      description: "Admins: reports waiting for a decision, oldest first.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().showReport.findMany({
          ...query,
          where: { status: "PENDING" },
          orderBy: { createdAt: "asc" },
          take: 100,
        });
      },
    }),
    hostsReadyForStamp: t.field({
      type: [HostRef],
      description: "Admins: hosts whose numbers are good enough for the Approved Host stamp.",
      resolve: async (_root, _args, ctx) => {
        await requireAdmin(ctx);
        const hosts = await db().event.findMany({
          where: {
            venue: { venueType: { in: ["popup", "house_show"] } },
            startsAt: { lt: new Date() },
            createdBy: { profile: { approvedHostAt: null } },
          },
          select: { createdById: true },
          distinct: ["createdById"],
          take: 500,
        });
        const ready: Host[] = [];
        for (const { createdById } of hosts) {
          if (!createdById) continue;
          if (!(await hostRecordFor(db(), createdById)).readyForStamp) continue;
          const profile = await db().profile.findUnique({
            where: { userId: createdById },
            select: { playerName: true },
          });
          ready.push({ id: createdById, name: profile?.playerName ?? "A host", approved: false });
        }
        return ready;
      },
    }),
  }));

  builder.mutationFields((t) => ({
    rateShow: t.field({
      type: "Boolean",
      description: "Thumbs up (true) or down (false) for a show you checked in to.",
      args: { eventId: t.arg.id({ required: true }), up: t.arg.boolean({ required: true }) },
      resolve: async (_root, { eventId, up }, ctx) => {
        const userId = requireUserId(ctx);
        const event = await db().event.findUnique({
          where: { id: eventId },
          select: { startsAt: true, status: true, createdById: true },
        });
        if (!event) throw notFound("Show");
        if (event.createdById === userId) throw badInput("You can't rate your own show");
        const age = Date.now() - event.startsAt.getTime();
        if (event.status !== "ACTIVE" || age < 0 || age > RATING_DAYS * DAY_MS) {
          throw badInput("Rate a show in the week after it");
        }
        const checkedIn = await db().checkIn.findFirst({
          where: { eventId, userId },
          select: { id: true },
        });
        if (!checkedIn) throw badInput("Check in at the show to rate it");
        await db().showRating.upsert({
          where: { eventId_userId: { eventId, userId } },
          create: { eventId, userId, up },
          update: { up },
        });
        return up;
      },
    }),

    reportShow: t.field({
      type: "Boolean",
      description: "Flag a show for an admin to look at. Once per show.",
      args: {
        eventId: t.arg.id({ required: true }),
        reason: t.arg.string({
          required: true,
          description: "FAKE, UNSAFE, WRONG_DETAILS or OTHER",
        }),
        note: t.arg.string(),
      },
      resolve: async (_root, { eventId, reason, note }, ctx) => {
        const userId = requireUserId(ctx);
        if (!REPORT_REASONS.some((r) => r.value === reason)) throw badInput("Pick a reason");
        const event = await db().event.findUnique({
          where: { id: eventId },
          select: { title: true, createdById: true },
        });
        if (!event) throw notFound("Show");
        if (event.createdById === userId) throw badInput("You can't report your own show");
        const already = await db().showReport.findUnique({
          where: { eventId_userId: { eventId, userId } },
          select: { id: true },
        });
        if (already) throw badInput("You already reported this show. An admin will look at it.");
        if (await hitLimit(`show-report:${userId}`, REPORTS_PER_DAY, DAY_MS)) {
          throw badInput("Try again tomorrow");
        }
        await db().showReport.create({
          data: { eventId, userId, reason, note: note?.trim().slice(0, 500) || null },
        });
        await notifyAdmins({
          kind: "ADMIN_REVIEW",
          title: `Show reported: ${event.title}`,
          body: REPORT_REASONS.find((r) => r.value === reason)!.label,
          link: "/admin",
        });
        return true;
      },
    }),

    reviewShowReport: t.field({
      type: "Boolean",
      description:
        "Admins: uphold a report (it counts against the host's trust; serious ones take the Approved Host stamp away) or dismiss it.",
      args: {
        id: t.arg.id({ required: true }),
        uphold: t.arg.boolean({ required: true }),
        serious: t.arg.boolean(),
      },
      resolve: async (_root, { id, uphold, serious }, ctx) => {
        await requireAdmin(ctx);
        const report: ShowReport | null = await db().showReport.findUnique({ where: { id } });
        if (!report) throw notFound("Report");
        if (report.status !== "PENDING") throw badInput("This report was already reviewed");
        const event = await db().event.findUniqueOrThrow({
          where: { id: report.eventId },
          select: { title: true, createdById: true },
        });
        await db().$transaction(async (tx) => {
          // Every report on the show is decided together: one host, one decision.
          await tx.showReport.updateMany({
            where: { eventId: report.eventId, status: "PENDING" },
            data: {
              status: uphold ? "APPROVED" : "REJECTED",
              serious: uphold && !!serious,
              reviewedAt: new Date(),
            },
          });
          if (uphold && serious && event.createdById) {
            await tx.profile.update({
              where: { userId: event.createdById },
              data: { approvedHostAt: null },
            });
          }
        });
        if (uphold && event.createdById) {
          await notify([event.createdById], {
            kind: "VENUE_REVIEW",
            title: `A report about ${event.title} was upheld`,
            body: serious
              ? "An admin agreed with a serious report about your show. The Approved Host stamp was taken away."
              : "An admin agreed with a report about your show. Your next shows are checked first for a while.",
            link: `/event/${report.eventId}`,
          });
        }
        return uphold;
      },
    }),

    giveHostStamp: t.field({
      type: "Boolean",
      description: "Admins: give a host the Approved Host stamp.",
      args: { userId: t.arg.id({ required: true }) },
      resolve: async (_root, { userId }, ctx) => {
        await requireAdmin(ctx);
        const profile = await db().profile.findUnique({ where: { userId } });
        if (!profile) throw notFound("Player");
        if (!profile.approvedHostAt) {
          await db().profile.update({ where: { userId }, data: { approvedHostAt: new Date() } });
          await notify(
            [userId],
            {
              kind: "VENUE_REVIEW",
              title: "You're an Approved Host",
              body: "Your shows now carry the Approved Host stamp. Thanks for running great shows.",
              link: "/achievements",
            },
            { email: true },
          );
        }
        return true;
      },
    }),

    takeHostStamp: t.field({
      type: "Boolean",
      description: "Admins: take the Approved Host stamp away.",
      args: { userId: t.arg.id({ required: true }) },
      resolve: async (_root, { userId }, ctx) => {
        await requireAdmin(ctx);
        await db().profile.updateMany({ where: { userId }, data: { approvedHostAt: null } });
        return false;
      },
    }),
  }));
}
