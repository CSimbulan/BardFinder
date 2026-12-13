import { cleanHandle, handleProblem } from "../../lib/handles";
import { db } from "../db/client";
import { hostedShows } from "../hosting";
import { findLink, linkPath } from "../links";
import { hitLimit } from "../rate-limit";
import type { Builder } from "./builder";
import { isAdmin } from "./access";
import { badInput, forbidden, notFound, requireUserId } from "./errors";

// Link names (bard.website/therainbirds) for bands, venues and hosts. Rules in src/lib/handles.ts.

/** Name changes a player can make a day (stops anyone sitting on names). */
const CHANGES_PER_DAY = 5;

export function addHandleSchema(builder: Builder) {
  const HandleKind = builder.enumType("HandleKind", {
    values: {
      ARTIST: { description: "A band or artist profile's link." },
      VENUE: { description: "A venue's link (its manager sets it)." },
      HOST: { description: "A host's link: opens their shows coming up." },
    } as const,
  });

  builder.prismaObjectFields("ArtistProfile", (t) => ({
    handle: t.string({
      nullable: true,
      description: "Its link name (bard.website/<handle>), if it picked one.",
      resolve: async (a) =>
        (await db().handle.findUnique({ where: { artistId: a.id }, select: { name: true } }))
          ?.name ?? null,
    }),
  }));

  builder.prismaObjectFields("Venue", (t) => ({
    handle: t.string({
      nullable: true,
      description: "Its link name (bard.website/<handle>), if its manager picked one.",
      resolve: async (v) =>
        (await db().handle.findUnique({ where: { venueId: v.id }, select: { name: true } }))
          ?.name ?? null,
    }),
  }));

  const HostHandle = builder
    .objectRef<{ name: string | null; canHave: boolean }>("HostHandle")
    .implement({
      description: "The signed-in player's host link.",
      fields: (t) => ({
        name: t.exposeString("name", { nullable: true }),
        canHave: t.exposeBoolean("canHave", {
          description: "Whether they've hosted a show yet (a host link needs one).",
        }),
      }),
    });

  builder.queryFields((t) => ({
    myHostHandle: t.field({
      type: HostHandle,
      resolve: async (_root, _args, ctx) => {
        const userId = requireUserId(ctx);
        const [handle, shows] = await Promise.all([
          db().handle.findUnique({ where: { hostId: userId }, select: { name: true } }),
          hostedShows(db(), userId),
        ]);
        return { name: handle?.name ?? null, canHave: shows.length > 0 };
      },
    }),
    hostShows: t.prismaField({
      type: ["Event"],
      description: "A host's pop-ups and house shows coming up, for their link's page.",
      args: { hostId: t.arg.id({ required: true }) },
      resolve: (query, _root, { hostId }) =>
        db().event.findMany({
          ...query,
          where: {
            createdById: hostId,
            createdBy: { deleteAfter: null },
            status: "ACTIVE",
            startsAt: { gte: new Date(Date.now() - 6 * 3_600_000) },
            venue: { venueType: { in: ["popup", "house_show"] } },
          },
          orderBy: { startsAt: "asc" },
          take: 30,
        }),
    }),
    hostName: t.string({
      nullable: true,
      args: { hostId: t.arg.id({ required: true }) },
      resolve: async (_root, { hostId }) =>
        (
          await db().profile.findFirst({
            where: { userId: hostId, user: { deleteAfter: null } },
            select: { playerName: true },
          })
        )?.playerName ?? null,
    }),
    handleProblem: t.string({
      nullable: true,
      description:
        "Why a link name can't be had (taken, or against the rules), or null if it's free.",
      args: { name: t.arg.string({ required: true }) },
      resolve: async (_root, { name: raw }) => {
        const name = cleanHandle(raw);
        const problem = handleProblem(name);
        if (problem) return problem;
        const taken = await db().handle.findUnique({ where: { name }, select: { name: true } });
        return taken ? "That name is taken" : null;
      },
    }),
    linkPath: t.string({
      nullable: true,
      description:
        'Where a show code or link name typed in search goes ("/event/…"), or null when it\'s neither.',
      args: { text: t.arg.string({ required: true }) },
      resolve: async (_root, { text }) => {
        if (text.length > 40) return null;
        const target = await findLink(text);
        return target ? linkPath(target, text) : null;
      },
    }),
  }));

  builder.mutationFields((t) => ({
    setHandle: t.string({
      nullable: true,
      description:
        "Pick, change or (with no name) drop the link name of your band (ARTIST, id of the profile), a venue you manage (VENUE, its id) or yourself as a host (HOST, no id). Returns the name.",
      args: {
        kind: t.arg({ type: HandleKind, required: true }),
        id: t.arg.id(),
        name: t.arg.string(),
      },
      resolve: async (_root, { kind, id, name: raw }, ctx) => {
        const userId = requireUserId(ctx);
        const admin = await isAdmin(ctx);
        let owner: { artistId?: string; venueId?: string; hostId?: string };
        if (kind === "ARTIST") {
          const artist = await db().artistProfile.findUnique({ where: { id: id ?? "" } });
          if (!artist) throw notFound("Artist profile");
          if (artist.userId !== userId && !admin) throw forbidden();
          owner = { artistId: artist.id };
        } else if (kind === "VENUE") {
          const venue = await db().venue.findUnique({ where: { id: id ?? "" } });
          if (!venue) throw notFound("Venue");
          if (venue.ownerId !== userId && !admin) throw forbidden();
          owner = { venueId: venue.id };
        } else {
          if (!(await hostedShows(db(), userId)).length && !admin) {
            throw badInput("Host a show first, then pick your link");
          }
          owner = { hostId: userId };
        }

        if (!raw?.trim()) {
          await db().handle.deleteMany({ where: owner });
          return null;
        }
        const name = cleanHandle(raw);
        const problem = handleProblem(name);
        if (problem) throw badInput(problem);
        const current = await db().handle.findFirst({ where: owner });
        if (current?.name === name) return name;
        if (await hitLimit(`handle:${userId}`, CHANGES_PER_DAY, 86_400_000)) {
          throw badInput("You can change links 5 times a day. Try again tomorrow.");
        }
        try {
          await db().$transaction([
            db().handle.deleteMany({ where: owner }),
            db().handle.create({ data: { name, ...owner } }),
          ]);
        } catch {
          throw badInput("That name is taken");
        }
        return name;
      },
    }),
  }));
}
