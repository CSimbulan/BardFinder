import {
  canSee,
  LOCATION_FRESH_MS,
  LOCATION_SEND_MS,
  MAX_CHOSEN_FRIENDS,
  parseSettings,
  SHARE_MINUTES,
  sharingNow,
  validCoordinates,
  type LocationAudience,
  type PlayerSettings,
} from "../../lib/location-sharing";
import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { hitLimit } from "../rate-limit";
import type { Builder } from "./builder";
import { badInput, requireUserId } from "./errors";
import { friendIds, type addSocialSchema } from "./social";

// Sharing your location (off by default, and always for 15, 30 or 60 minutes). Off, nothing
// about where you are reaches the server. On, the open map sends your position about once a
// minute and only your friends see it: all of them, or the ones you picked. Nobody else does,
// admins included. Turning it off, or the timer running out, deletes the position.

async function settingsOf(userId: string) {
  const profile = await db().profile.findUniqueOrThrow({
    where: { userId },
    select: { settings: true },
  });
  const raw =
    profile.settings && typeof profile.settings === "object" && !Array.isArray(profile.settings)
      ? (profile.settings as Prisma.JsonObject)
      : {};
  return { raw, settings: parseSettings(raw) };
}

/** The friends who can see `settings`' owner while they share (user ids). */
function audienceOf(settings: PlayerSettings, friends: string[]) {
  if (settings.audience === "ALL") return friends;
  const chosen = new Set(settings.friendIds);
  return friends.filter((id) => chosen.has(id));
}

export function addLocationSchema(
  builder: Builder,
  { Player }: ReturnType<typeof addSocialSchema>,
) {
  const SharedLocationRef = builder.prismaObject("SharedLocation", {
    description: "Where a friend who shares their location with you is.",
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

  const LocationAudienceEnum = builder.enumType("LocationAudience", {
    values: {
      ALL: { value: "ALL", description: "All your friends." },
      CHOSEN: { value: "CHOSEN", description: "Only the friends you picked." },
    } as const,
  });

  type Sharing = PlayerSettings & { on: boolean; viewers: number };
  const LocationSharingRef = builder.objectRef<Sharing>("LocationSharing").implement({
    description: "The signed-in player's location sharing.",
    fields: (t) => ({
      on: t.exposeBoolean("on", { description: "Sharing right now (the timer hasn't run out)." }),
      until: t.field({
        type: "DateTime",
        nullable: true,
        description: "When sharing switches itself off (while on).",
        resolve: (s) => (s.on ? s.shareUntil : null),
      }),
      audience: t.field({ type: LocationAudienceEnum, resolve: (s) => s.audience }),
      friendIds: t.idList({
        description: "The friends picked for CHOSEN (still friends only).",
        resolve: (s) => s.friendIds,
      }),
      viewers: t.exposeInt("viewers", {
        description: "How many friends can see you while you share.",
      }),
    }),
  });

  builder.queryFields((t) => ({
    shareLocation: t.boolean({
      description: "Whether the signed-in player is sharing their location right now.",
      resolve: async (_root, _args, ctx) => {
        if (!ctx.userId) return false;
        return sharingNow((await settingsOf(ctx.userId)).settings);
      },
    }),
    locationSharing: t.field({
      type: LocationSharingRef,
      description: "The signed-in player's location sharing: on or off, until when, and who sees.",
      resolve: async (_root, _args, ctx) => {
        const userId = requireUserId(ctx);
        const { settings } = await settingsOf(userId);
        const friends = await friendIds(ctx);
        const friendSet = new Set(friends);
        return {
          ...settings,
          on: sharingNow(settings),
          friendIds: settings.friendIds.filter((id) => friendSet.has(id)),
          viewers: audienceOf(settings, friends).length,
        };
      },
    }),
    sharedLocations: t.prismaField({
      type: [SharedLocationRef],
      description:
        "Friends sharing their location with you right now. Never the signed-in player, and never anyone who isn't your friend, whatever your role.",
      resolve: async (query, _root, _args, ctx) => {
        const userId = requireUserId(ctx);
        const now = new Date();
        // Positions nobody can see any more go: the longest share is an hour, sent every minute.
        await db().sharedLocation.deleteMany({
          where: { updatedAt: { lt: new Date(now.getTime() - LOCATION_FRESH_MS) } },
        });
        const friends = await friendIds(ctx);
        if (!friends.length) return [];
        const profiles = await db().profile.findMany({
          where: { userId: { in: friends } },
          select: { userId: true, settings: true },
        });
        const visible: string[] = [];
        const stopped: string[] = [];
        for (const profile of profiles) {
          const settings = parseSettings(profile.settings);
          if (!sharingNow(settings, now)) stopped.push(profile.userId);
          else if (canSee(settings, userId, now)) visible.push(profile.userId);
        }
        // Friends whose timer ran out: their position goes now, not just out of sight.
        if (stopped.length) {
          await db().sharedLocation.deleteMany({ where: { userId: { in: stopped } } });
        }
        if (!visible.length) return [];
        return db().sharedLocation.findMany({
          ...query,
          where: {
            userId: { in: visible },
            updatedAt: { gte: new Date(now.getTime() - LOCATION_FRESH_MS) },
          },
          take: 500,
        });
      },
    }),
  }));

  builder.mutationFields((t) => ({
    setShareLocation: t.boolean({
      description:
        "Start sharing your location for 15, 30 or 60 minutes, or stop. Stopping deletes where you were straight away.",
      args: {
        on: t.arg.boolean({ required: true }),
        minutes: t.arg.int({ description: "15, 30 or 60. Needed to turn sharing on." }),
      },
      resolve: async (_root, { on, minutes }, ctx) => {
        const userId = requireUserId(ctx);
        if (on && !SHARE_MINUTES.includes(minutes as (typeof SHARE_MINUTES)[number])) {
          throw badInput("Share for 15, 30 or 60 minutes");
        }
        const { raw } = await settingsOf(userId);
        const settings = {
          ...raw,
          shareLocation: on,
          shareUntil: on ? new Date(Date.now() + minutes! * 60_000).toISOString() : null,
        };
        await db().$transaction([
          db().profile.update({ where: { userId }, data: { settings } }),
          ...(on ? [] : [db().sharedLocation.deleteMany({ where: { userId } })]),
        ]);
        return on;
      },
    }),
    setLocationAudience: t.boolean({
      description:
        "Who sees you while you share: all your friends, or only the ones you pick. Works on or off.",
      args: {
        audience: t.arg({ type: LocationAudienceEnum, required: true }),
        friendIds: t.arg.idList({ description: "The friends to pick, for CHOSEN." }),
      },
      resolve: async (_root, args, ctx) => {
        const userId = requireUserId(ctx);
        const audience: LocationAudience = args.audience;
        const asked = [...new Set((args.friendIds ?? []).map(String))];
        if (asked.length > MAX_CHOSEN_FRIENDS) throw badInput("That's too many friends");
        // Only real friends can be picked.
        const friends = new Set(await friendIds(ctx));
        const picked = asked.filter((id) => friends.has(id));
        const { raw } = await settingsOf(userId);
        await db().profile.update({
          where: { userId },
          data: { settings: { ...raw, shareAudience: audience, shareFriendIds: picked } },
        });
        return true;
      },
    }),
    updateSharedLocation: t.boolean({
      description:
        "While sharing: where you are now (the map sends it about once a minute). Refused while sharing is off or its time is up.",
      args: {
        latitude: t.arg.float({ required: true }),
        longitude: t.arg.float({ required: true }),
      },
      resolve: async (_root, { latitude, longitude }, ctx) => {
        const userId = requireUserId(ctx);
        if (!validCoordinates(latitude, longitude)) throw badInput("That isn't a real place");
        const { settings } = await settingsOf(userId);
        if (!sharingNow(settings)) {
          // The timer ran out: forget where they were.
          await db().sharedLocation.deleteMany({ where: { userId } });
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
