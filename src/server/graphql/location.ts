import {
  LOCATION_FRESH_MS,
  LOCATION_SEND_MS,
  parseSettings,
  validCoordinates,
} from "../../lib/location-sharing";
import { db } from "../db/client";
import { hitLimit } from "../rate-limit";
import { isAdmin } from "./access";
import type { Builder } from "./builder";
import { badInput, requireUserId } from "./errors";
import { friendIds, type addSocialSchema } from "./social";

// Sharing your location (off by default). Off, nothing about where you are reaches the server.
// On, the open map sends your position about once a minute; your friends see you on their map,
// and admins see everyone who shares. Turning it off deletes the position at once.

export function addLocationSchema(
  builder: Builder,
  { Player }: ReturnType<typeof addSocialSchema>,
) {
  const SharedLocationRef = builder.prismaObject("SharedLocation", {
    description: "Where a player who shares their location is.",
    fields: (t) => ({
      latitude: t.exposeFloat("latitude"),
      longitude: t.exposeFloat("longitude"),
      updatedAt: t.expose("updatedAt", { type: "DateTime" }),
      player: t.field({
        type: Player,
        resolve: (location) =>
          db().profile.findUniqueOrThrow({ where: { userId: location.userId } }),
      }),
    }),
  });

  builder.queryFields((t) => ({
    shareLocation: t.boolean({
      description:
        "Whether the signed-in player shares their location (off unless they turn it on).",
      resolve: async (_root, _args, ctx) => {
        if (!ctx.userId) return false;
        const profile = await db().profile.findUnique({
          where: { userId: ctx.userId },
          select: { settings: true },
        });
        return parseSettings(profile?.settings).shareLocation;
      },
    }),
    sharedLocations: t.prismaField({
      type: [SharedLocationRef],
      description:
        "Friends sharing their location right now (admins: everyone sharing). Never the signed-in player.",
      resolve: async (query, _root, _args, ctx) => {
        const userId = requireUserId(ctx);
        const admin = await isAdmin(ctx);
        const fresh = { gte: new Date(Date.now() - LOCATION_FRESH_MS) };
        return db().sharedLocation.findMany({
          ...query,
          where: admin
            ? { userId: { not: userId }, updatedAt: fresh }
            : { userId: { in: await friendIds(ctx) }, updatedAt: fresh },
          take: 500,
        });
      },
    }),
  }));

  builder.mutationFields((t) => ({
    setShareLocation: t.boolean({
      description:
        "Turn sharing your location on or off. Off deletes where you were straight away.",
      args: { on: t.arg.boolean({ required: true }) },
      resolve: async (_root, { on }, ctx) => {
        const userId = requireUserId(ctx);
        const profile = await db().profile.findUniqueOrThrow({
          where: { userId },
          select: { settings: true },
        });
        const settings = {
          ...(profile.settings && typeof profile.settings === "object" ? profile.settings : {}),
          shareLocation: on,
        };
        await db().$transaction([
          db().profile.update({ where: { userId }, data: { settings } }),
          ...(on ? [] : [db().sharedLocation.deleteMany({ where: { userId } })]),
        ]);
        return on;
      },
    }),
    updateSharedLocation: t.boolean({
      description:
        "While sharing: where you are now (the map sends it about once a minute). Refused while sharing is off.",
      args: {
        latitude: t.arg.float({ required: true }),
        longitude: t.arg.float({ required: true }),
      },
      resolve: async (_root, { latitude, longitude }, ctx) => {
        const userId = requireUserId(ctx);
        if (!validCoordinates(latitude, longitude)) throw badInput("That isn't a real place");
        const profile = await db().profile.findUnique({
          where: { userId },
          select: { settings: true },
        });
        if (!parseSettings(profile?.settings).shareLocation) {
          throw badInput("Turn on Share My Location in Settings first");
        }
        // A few a minute at most, whatever the page does.
        if (await hitLimit(`location:${userId}`, 4, LOCATION_SEND_MS)) return false;
        await db().sharedLocation.upsert({
          where: { userId },
          create: { userId, latitude, longitude },
          update: { latitude, longitude },
        });
        return true;
      },
    }),
  }));
}
