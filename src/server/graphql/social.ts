import {
  INSIDE_VENUE_M,
  performingSchema,
  PERFORMING_POSTS_PER_DAY,
  PIN_KEEP_DAYS,
  SAME_BUSKER_M,
  SPOTS_PER_DAY,
  SPOTTED_MINUTES,
  spottedSchema,
} from "../../lib/buskers";
import { parseCharacter } from "../../lib/character";
import {
  CODE_LOOKUPS_PER_HOUR,
  FRIEND_REQUESTS_PER_DAY,
  FRIEND_SHOWS,
  normaliseFriendCode,
  pairKey,
} from "../../lib/friends";
import { earnedAchievements } from "../../lib/progress";
import { parseEquipped } from "../../lib/store-catalog";
import { distanceMeters } from "../../lib/venues";
import { Prisma, type Profile } from "../../generated/prisma/client";
import { db } from "../db/client";
import { notify } from "../notify";
import { hitLimit } from "../rate-limit";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import { asPlayer, isAdmin, limitMessage } from "./access";
import type { Builder } from "./builder";
import type { Context } from "./context";
import { badInput, notFound, parse, requireUserId } from "./errors";
import type { addPlayerSchema } from "./player";
import { LISTED_EVENT } from "./events";
import { statsFor, type PointsTypes } from "./points";

/** How close a place has to be for a busker to be "Playing near" it. */
const NEAR_PLACE_METERS = 300;

// Friends and buskers. Friends see each other's player name, character, level, achievements and
// the shows they're going to: never location, check-ins or balances. Busker pins are public, but
// never say who posted them.

type Tx = Prisma.TransactionClient;
type PlayerTypes = ReturnType<typeof addPlayerSchema>;

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

/** Where the signed-in player stands with someone. */
type Relation = "NONE" | "FRIENDS" | "REQUEST_SENT" | "REQUEST_RECEIVED";

/** The signed-in player's friendships and requests, by the other player's id, once per request. */
const relationLoads = new WeakMap<Context, Promise<Map<string, Relation>>>();
function relations(ctx: Context): Promise<Map<string, Relation>> {
  const userId = ctx.userId;
  if (!userId) return Promise.resolve(new Map());
  let load = relationLoads.get(ctx);
  if (!load) {
    load = db()
      .friendship.findMany({
        // A deleted account (still inside its 30 days) is gone to everyone else.
        where: {
          OR: [{ requesterId: userId }, { addresseeId: userId }],
          requester: { deleteAfter: null },
          addressee: { deleteAfter: null },
        },
        select: { requesterId: true, addresseeId: true, status: true },
      })
      .then(
        (rows) =>
          new Map(
            rows.map((row) => {
              const asked = row.requesterId === userId;
              const other = asked ? row.addresseeId : row.requesterId;
              const relation: Relation =
                row.status === "ACCEPTED" ? "FRIENDS" : asked ? "REQUEST_SENT" : "REQUEST_RECEIVED";
              return [other, relation];
            }),
          ),
      );
    relationLoads.set(ctx, load);
  }
  return load;
}

/** Forget the cached relations after a change, so fields later in the response are current. */
const forgetRelations = (ctx: Context) => {
  relationLoads.delete(ctx);
  friendsGoingLoads.delete(ctx);
};

export async function friendIds(ctx: Context): Promise<string[]> {
  const all = await relations(ctx);
  return [...all].filter(([, relation]) => relation === "FRIENDS").map(([id]) => id);
}

/**
 * The signed-in player's friends going to each show, by event id, sorted by name. Loaded once per
 * request, so a list of shows (Discover, the Calendar) costs one query, not one per show.
 */
const friendsGoingLoads = new WeakMap<Context, Promise<Map<string, Profile[]>>>();
function friendsGoingByEvent(ctx: Context): Promise<Map<string, Profile[]>> {
  let load = friendsGoingLoads.get(ctx);
  if (!load) {
    load = friendIds(ctx).then(async (ids) => {
      const byEvent = new Map<string, Profile[]>();
      if (!ids.length) return byEvent;
      const rsvps = await db().rsvp.findMany({
        where: { userId: { in: ids }, user: { profile: { isNot: null } } },
        select: { eventId: true, user: { select: { profile: true } } },
        orderBy: { user: { profile: { playerName: "asc" } } },
      });
      for (const { eventId, user } of rsvps) {
        if (!user.profile) continue;
        byEvent.set(eventId, [...(byEvent.get(eventId) ?? []), user.profile]);
      }
      return byEvent;
    });
    friendsGoingLoads.set(ctx, load);
  }
  return load;
}

const isFriend = async (ctx: Context, userId: string) =>
  (await relations(ctx)).get(userId) === "FRIENDS";

/** Friends see each other's profiles; admins can see anyone's (from the admin look-up). */
const canSeeProfile = async (ctx: Context, userId: string) =>
  (await isFriend(ctx, userId)) || (await isAdmin(ctx));

/** Live pins: not ended, not expired. */
const livePin = (now = new Date()): Prisma.BuskerPinWhereInput => ({
  endedAt: null,
  expiresAt: { gt: now },
});

/** Roughly `metres` around a point, as a box for an indexed-ish first pass. */
function boxAround(latitude: number, longitude: number, metres: number) {
  const dLat = metres / 111_000;
  const dLng = metres / (111_000 * Math.cos((latitude * Math.PI) / 180));
  return {
    latitude: { gte: latitude - dLat, lte: latitude + dLat },
    longitude: { gte: longitude - dLng, lte: longitude + dLng },
  };
}

/** The nearest of `rows` within `metres` of the point, if any. */
function nearest<T extends { latitude: number; longitude: number }>(
  rows: T[],
  point: { latitude: number; longitude: number },
  metres: number,
): T | undefined {
  return rows
    .map((row) => ({ row, distance: distanceMeters(point, row) }))
    .filter((r) => r.distance <= metres)
    .sort((a, b) => a.distance - b.distance)[0]?.row;
}

/** Delete pins that expired more than PIN_KEEP_DAYS ago (done whenever a pin is placed). */
const forgetOldPins = (tx: Tx) =>
  tx.buskerPin.deleteMany({
    where: { expiresAt: { lt: new Date(Date.now() - PIN_KEEP_DAYS * 86_400_000) } },
  });

/** A player with a character, by id, or NOT_FOUND. */
async function playerProfile(userId: string, client: Tx | ReturnType<typeof db> = db()) {
  const profile = await client.profile.findUnique({ where: { userId } });
  if (!profile?.characterCreated) throw notFound("Player");
  return profile;
}

/** Adds friends, friend requests and busker pins to the schema being built. */
export function addSocialSchema(
  builder: Builder,
  { CharacterRef, EquippedRef }: PlayerTypes,
  { StatSheetRef }: PointsTypes,
) {
  const FriendRelation = builder.enumType("FriendRelation", {
    values: {
      NONE: {},
      FRIENDS: {},
      REQUEST_SENT: { description: "The signed-in player asked; waiting for them." },
      REQUEST_RECEIVED: { description: "They asked the signed-in player." },
    } as const,
  });

  const Player = builder.prismaObject("Profile", {
    variant: "Player",
    description:
      "Another player as the signed-in player sees them. Achievements and shows only for friends; never location, check-ins or balances.",
    fields: (t) => ({
      id: t.exposeID("userId"),
      playerName: t.exposeString("playerName"),
      level: t.exposeInt("level"),
      favoriteGenres: t.exposeStringList("favoriteGenres"),
      character: t.field({
        type: CharacterRef,
        nullable: true,
        resolve: (profile) => parseCharacter(profile.character),
      }),
      equipped: t.field({
        type: EquippedRef,
        resolve: (profile) => parseEquipped(profile.equipped),
      }),
      relation: t.field({
        type: FriendRelation,
        resolve: async (profile, _args, ctx) =>
          (await relations(ctx)).get(profile.userId) ?? "NONE",
      }),
      stats: t.field({
        type: StatSheetRef,
        nullable: true,
        description:
          "Their Stat Sheet (gigs, venues, genres they go to). Friends (and admins) only.",
        resolve: async (profile, _args, ctx) =>
          (await canSeeProfile(ctx, profile.userId)) ? statsFor(profile.userId) : null,
      }),
      achievements: t.stringList({
        nullable: true,
        description:
          "The trophies they've earned (ids from src/lib/progress.ts). Friends (and admins) only.",
        resolve: async (profile, _args, ctx) => {
          if (!(await canSeeProfile(ctx, profile.userId))) return null;
          const checkIns = await db().checkIn.count({ where: { userId: profile.userId } });
          return earnedAchievements(checkIns).map((a) => a.type);
        },
      }),
      goingTo: t.prismaField({
        type: ["Event"],
        nullable: true,
        description: `Upcoming shows they're going to, soonest first (at most ${FRIEND_SHOWS}). Friends (and admins) only.`,
        resolve: async (query, profile, _args, ctx) => {
          if (!(await canSeeProfile(ctx, profile.userId))) return null;
          return db().event.findMany({
            ...query,
            where: {
              ...LISTED_EVENT,
              startsAt: { gte: torontoDayRange().gte },
              rsvps: { some: { userId: profile.userId } },
            },
            orderBy: [{ startsAt: "asc" }, { id: "asc" }],
            take: FRIEND_SHOWS,
          });
        },
      }),
    }),
  });

  builder.prismaObject("Friendship", {
    name: "FriendRequest",
    description: "A friend request waiting for an answer.",
    fields: (t) => ({
      id: t.exposeID("id"),
      createdAt: t.expose("createdAt", { type: "DateTime" }),
      from: t.field({
        type: Player,
        resolve: (row) => db().profile.findUniqueOrThrow({ where: { userId: row.requesterId } }),
      }),
      to: t.field({
        type: Player,
        resolve: (row) => db().profile.findUniqueOrThrow({ where: { userId: row.addresseeId } }),
      }),
    }),
  });

  builder.prismaObjectFields("Event", (t) => ({
    friendsGoing: t.field({
      type: [Player],
      description: "The signed-in player's friends who are going.",
      resolve: async (event, _args, ctx) => (await friendsGoingByEvent(ctx)).get(event.id) ?? [],
    }),
  }));

  const BuskerPinKind = builder.enumType("BuskerPinKind", {
    values: {
      PERFORMING: { description: "A busker who put themselves on the map." },
      SPOTTED: { description: "A player who saw one." },
    } as const,
  });

  const BuskerPin = builder.prismaObject("BuskerPin", {
    description: "A street musician on the map for a while. Who posted it is never shown.",
    fields: (t) => ({
      id: t.exposeID("id"),
      kind: t.expose("kind", { type: BuskerPinKind }),
      name: t.exposeString("name", { nullable: true, description: "PERFORMING only." }),
      genre: t.exposeString("genre"),
      description: t.exposeString("description", { nullable: true }),
      tipUrl: t.exposeString("tipUrl", { nullable: true }),
      latitude: t.exposeFloat("latitude"),
      longitude: t.exposeFloat("longitude"),
      expiresAt: t.expose("expiresAt", { type: "DateTime" }),
      sightings: t.relationCount("sightings", { description: "Players who spotted them." }),
      nearPlace: t.string({
        nullable: true,
        description:
          'The closest place on the map within 300 m, for "Playing near ...". Null when none is that close.',
        resolve: async (pin) => {
          const box = { lat: NEAR_PLACE_METERS / 111_000, lng: NEAR_PLACE_METERS / 80_000 };
          const venues = await db().venue.findMany({
            where: {
              ...VISIBLE_VENUE,
              venueType: { notIn: ["popup", "house_show"] },
              latitude: { gte: pin.latitude - box.lat, lte: pin.latitude + box.lat },
              longitude: { gte: pin.longitude - box.lng, lte: pin.longitude + box.lng },
            },
            select: { name: true, latitude: true, longitude: true },
            take: 50,
          });
          const near = venues
            .map((v) => ({ name: v.name, d: distanceMeters(pin, v) }))
            .filter((v) => v.d <= NEAR_PLACE_METERS)
            .sort((x, y) => x.d - y.d)[0];
          return near?.name ?? null;
        },
      }),
      mine: t.boolean({
        description: "Whether the signed-in player posted it (and so can end it).",
        resolve: (pin, _args, ctx) => pin.postedById === ctx.userId,
      }),
      spottedByMe: t.boolean({
        select: (_args, ctx) => ({
          sightings: { where: { userId: ctx.userId ?? "" }, select: { userId: true } },
        }),
        resolve: (pin) => pin.sightings.length > 0,
      }),
    }),
  });

  const SpotResult = builder
    .objectRef<{ pinId: string; addedToExisting: boolean }>("SpotResult")
    .implement({
      fields: (t) => ({
        pin: t.prismaField({
          type: "BuskerPin",
          resolve: (query, result) =>
            db().buskerPin.findUniqueOrThrow({ ...query, where: { id: result.pinId } }),
        }),
        addedToExisting: t.exposeBoolean("addedToExisting", {
          description: "True when the spot was added to a pin already nearby.",
        }),
      }),
    });

  const location = (
    t: PothosSchemaTypes.InputFieldBuilder<typeof builder.$inferSchemaTypes, "InputObject">,
  ) => ({
    latitude: t.float({ required: true }),
    longitude: t.float({ required: true }),
    accuracy: t.float({ required: true, description: "Metres, as the phone reports it." }),
  });

  const PerformingPinInput = builder.inputType("PerformingPinInput", {
    fields: (t) => ({
      ...location(t),
      name: t.string({ required: true }),
      genre: t.string({ required: true }),
      description: t.string(),
      tipLink: t.string({ description: "A link on one of the tip sites, as typed." }),
      hours: t.int({ required: true, description: "1 to 4." }),
    }),
  });

  const SpottedPinInput = builder.inputType("SpottedPinInput", {
    fields: (t) => ({
      ...location(t),
      genre: t.string({ required: true }),
      description: t.string(),
    }),
  });

  builder.queryFields((t) => ({
    friends: t.field({
      type: [Player],
      description: "The signed-in player's friends, by name.",
      resolve: async (_root, _args, ctx) => {
        requireUserId(ctx);
        const ids = await friendIds(ctx);
        return db().profile.findMany({
          where: { userId: { in: ids } },
          orderBy: [{ playerName: "asc" }, { userId: "asc" }],
        });
      },
    }),
    friendRequests: t.prismaField({
      type: ["Friendship"],
      description: "Requests other players sent the signed-in player, newest first.",
      resolve: (query, _root, _args, ctx) =>
        db().friendship.findMany({
          ...query,
          where: {
            addresseeId: requireUserId(ctx),
            status: "PENDING",
            requester: { deleteAfter: null },
          },
          orderBy: { createdAt: "desc" },
        }),
    }),
    sentFriendRequests: t.prismaField({
      type: ["Friendship"],
      description: "Requests the signed-in player sent that are still waiting, newest first.",
      resolve: (query, _root, _args, ctx) =>
        db().friendship.findMany({
          ...query,
          where: {
            requesterId: requireUserId(ctx),
            status: "PENDING",
            addressee: { deleteAfter: null },
          },
          orderBy: { createdAt: "desc" },
        }),
    }),
    playerByFriendCode: t.field({
      type: Player,
      nullable: true,
      description: `Look up a player by friend code (at most ${CODE_LOOKUPS_PER_HOUR} lookups an hour).`,
      args: { code: t.arg.string({ required: true }) },
      resolve: async (_root, { code }, ctx) => {
        const userId = requireUserId(ctx);
        const friendCode = normaliseFriendCode(code);
        if (!friendCode) throw badInput("Friend codes are 6 letters and numbers");
        if (await hitLimit(`friend-code:${userId}`, CODE_LOOKUPS_PER_HOUR, 60 * 60_000)) {
          throw badInput("That's a lot of codes. Try again in an hour.");
        }
        const profile = await db().profile.findUnique({
          where: { friendCode },
          include: { user: { select: { deleteAfter: true } } },
        });
        if (!profile?.characterCreated || profile.user.deleteAfter) return null;
        if (profile.userId === userId) throw badInput("That's your own code");
        return profile;
      },
    }),
    player: t.field({
      type: Player,
      description: "A friend's profile (admins: anyone's). Anyone else is NOT_FOUND.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (_root, { id }, ctx) => {
        requireUserId(ctx);
        if (!(await canSeeProfile(ctx, String(id)))) throw notFound("Player");
        return playerProfile(String(id));
      },
    }),
    buskerPins: t.prismaField({
      type: ["BuskerPin"],
      description: "Buskers on the map right now.",
      resolve: (query) =>
        db().buskerPin.findMany({
          ...query,
          where: livePin(),
          orderBy: { createdAt: "desc" },
          take: 300,
        }),
    }),
  }));

  builder.mutationFields((t) => ({
    sendFriendRequest: t.field({
      type: Player,
      description:
        "Ask the player with this friend code to be friends. If they already asked, you're friends at once.",
      args: { code: t.arg.string({ required: true }) },
      resolve: async (_root, { code }, ctx) => {
        const userId = requireUserId(ctx);
        const friendCode = normaliseFriendCode(code);
        if (!friendCode) throw badInput("Friend codes are 6 letters and numbers");
        const result = await asPlayer(userId, "add friends", async (tx) => {
          const other = await tx.profile.findUnique({
            where: { friendCode },
            include: { user: { select: { deleteAfter: true } } },
          });
          if (!other?.characterCreated || other.user.deleteAfter) {
            throw badInput("No player has that code");
          }
          if (other.userId === userId) throw badInput("That's your own code");
          const key = pairKey(userId, other.userId);
          const existing = await tx.friendship.findUnique({ where: { pairKey: key } });
          if (existing?.status === "ACCEPTED") throw badInput("You're already friends");
          if (existing && existing.requesterId === userId) {
            throw badInput("You already sent them a request");
          }
          if (existing) {
            await tx.friendship.update({
              where: { id: existing.id },
              data: { status: "ACCEPTED", acceptedAt: new Date() },
            });
            return other;
          }
          const sentToday = await tx.friendship.count({
            where: { requesterId: userId, createdAt: torontoDayRange() },
          });
          if (sentToday >= FRIEND_REQUESTS_PER_DAY) {
            throw badInput(limitMessage(FRIEND_REQUESTS_PER_DAY, "send friend requests"));
          }
          await tx.friendship.create({
            data: { requesterId: userId, addresseeId: other.userId, pairKey: key },
          });
          return other;
        }).catch((err) => {
          // They asked at the same moment: their request is there now.
          if (isUniqueViolation(err)) {
            throw badInput("They just sent you a request. Accept it under Requests.");
          }
          throw err;
        });
        forgetRelations(ctx);
        return result;
      },
    }),
    respondToFriendRequest: t.boolean({
      description: "Accept or decline a request sent to the signed-in player.",
      args: { id: t.arg.id({ required: true }), accept: t.arg.boolean({ required: true }) },
      resolve: async (_root, { id, accept }, ctx) => {
        const userId = requireUserId(ctx);
        const where = { id: String(id), addresseeId: userId, status: "PENDING" as const };
        const done = accept
          ? await db().friendship.updateMany({
              where,
              data: { status: "ACCEPTED", acceptedAt: new Date() },
            })
          : await db().friendship.deleteMany({ where });
        if (done.count === 0) throw notFound("Friend request");
        if (accept) {
          const [request, me] = await Promise.all([
            db().friendship.findUnique({
              where: { id: String(id) },
              select: { requesterId: true },
            }),
            db().profile.findUnique({ where: { userId }, select: { playerName: true } }),
          ]);
          if (request) {
            await notify([request.requesterId], {
              kind: "FRIEND",
              title: `${me?.playerName || "A player"} accepted your friend request`,
              body: "You're friends now: you'll see the shows each other are going to.",
              link: "/friends",
            });
          }
        }
        forgetRelations(ctx);
        return true;
      },
    }),
    cancelFriendRequest: t.boolean({
      description: "Take back a request the signed-in player sent.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (_root, { id }, ctx) => {
        const userId = requireUserId(ctx);
        const done = await db().friendship.deleteMany({
          where: { id: String(id), requesterId: userId, status: "PENDING" },
        });
        if (done.count === 0) throw notFound("Friend request");
        forgetRelations(ctx);
        return true;
      },
    }),
    removeFriend: t.boolean({
      args: { playerId: t.arg.id({ required: true }) },
      resolve: async (_root, { playerId }, ctx) => {
        const userId = requireUserId(ctx);
        const done = await db().friendship.deleteMany({
          where: { pairKey: pairKey(userId, String(playerId)), status: "ACCEPTED" },
        });
        if (done.count === 0) throw notFound("Friend");
        forgetRelations(ctx);
        return true;
      },
    }),

    goLive: t.prismaField({
      type: "BuskerPin",
      description:
        "Put yourself on the map as a busker for 1-4 hours. Ends any set you're already live with.",
      args: { input: t.arg({ type: PerformingPinInput, required: true }) },
      resolve: async (query, _root, { input }, ctx) => {
        const userId = requireUserId(ctx);
        const pin = parse(performingSchema, input);
        const id = await asPlayer(userId, "go live on the map", async (tx) => {
          await forgetOldPins(tx);
          const today = await tx.buskerPin.count({
            where: { postedById: userId, kind: "PERFORMING", createdAt: torontoDayRange() },
          });
          if (today >= PERFORMING_POSTS_PER_DAY) {
            throw badInput(limitMessage(PERFORMING_POSTS_PER_DAY, "go live"));
          }
          const venues = await tx.venue.findMany({
            where: { ...VISIBLE_VENUE, ...boxAround(pin.latitude, pin.longitude, INSIDE_VENUE_M) },
            select: { name: true, latitude: true, longitude: true },
          });
          const inside = nearest(venues, pin, INSIDE_VENUE_M);
          if (inside) {
            throw badInput(`You're at ${inside.name}. Check in there instead of busking.`);
          }
          const now = new Date();
          await tx.buskerPin.updateMany({
            where: { postedById: userId, kind: "PERFORMING", ...livePin(now) },
            data: { endedAt: now },
          });
          const created = await tx.buskerPin.create({
            data: {
              kind: "PERFORMING",
              postedById: userId,
              name: pin.name,
              genre: pin.genre,
              description: pin.description,
              tipUrl: pin.tipLink,
              latitude: pin.latitude,
              longitude: pin.longitude,
              expiresAt: new Date(now.getTime() + pin.hours * 60 * 60_000),
            },
            select: { id: true },
          });
          return created.id;
        });
        return db().buskerPin.findUniqueOrThrow({ ...query, where: { id } });
      },
    }),
    spotBusker: t.field({
      type: SpotResult,
      description: `Say you see a busker here. Within ${SAME_BUSKER_M} m of a live pin it adds to that pin; otherwise it drops a new one for ${SPOTTED_MINUTES} minutes.`,
      args: { input: t.arg({ type: SpottedPinInput, required: true }) },
      resolve: async (_root, { input }, ctx) => {
        const userId = requireUserId(ctx);
        const spot = parse(spottedSchema, input);
        return asPlayer(userId, "spot buskers", async (tx) => {
          await forgetOldPins(tx);
          const today = await tx.buskerSighting.count({
            where: { userId, createdAt: torontoDayRange() },
          });
          if (today >= SPOTS_PER_DAY) throw badInput(limitMessage(SPOTS_PER_DAY, "spot buskers"));
          const now = new Date();
          const until = new Date(now.getTime() + SPOTTED_MINUTES * 60_000);
          const nearby = await tx.buskerPin.findMany({
            where: { ...livePin(now), ...boxAround(spot.latitude, spot.longitude, SAME_BUSKER_M) },
            select: {
              id: true,
              kind: true,
              postedById: true,
              latitude: true,
              longitude: true,
              expiresAt: true,
            },
          });
          const existing = nearest(nearby, spot, SAME_BUSKER_M);
          if (existing) {
            if (existing.kind === "PERFORMING" && existing.postedById === userId) {
              throw badInput("That's you! You're already live here.");
            }
            try {
              await tx.buskerSighting.create({ data: { pinId: existing.id, userId } });
            } catch (err) {
              if (isUniqueViolation(err)) throw badInput("You already spotted this busker");
              throw err;
            }
            // A spotted pin stays up while people keep seeing them; a busker's own pin keeps
            // the time they chose.
            if (existing.kind === "SPOTTED" && existing.expiresAt < until) {
              await tx.buskerPin.update({ where: { id: existing.id }, data: { expiresAt: until } });
            }
            return { pinId: existing.id, addedToExisting: true };
          }
          const created = await tx.buskerPin.create({
            data: {
              kind: "SPOTTED",
              postedById: userId,
              genre: spot.genre,
              description: spot.description,
              latitude: spot.latitude,
              longitude: spot.longitude,
              expiresAt: until,
              sightings: { create: { userId } },
            },
            select: { id: true },
          });
          return { pinId: created.id, addedToExisting: false };
        });
      },
    }),
    endBuskerPin: t.boolean({
      description: "Take a pin off the map: your own, or any pin if you're an admin.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (_root, { id }, ctx) => {
        const userId = requireUserId(ctx);
        const pin = await db().buskerPin.findUnique({
          where: { id: String(id) },
          select: { postedById: true, endedAt: true },
        });
        const mine = pin?.postedById === userId;
        if (!pin || pin.endedAt || !(mine || (await isAdmin(ctx)))) throw notFound("Busker pin");
        await db().buskerPin.update({
          where: { id: String(id) },
          data: { endedAt: new Date(), removedById: mine ? null : userId },
        });
        return true;
      },
    }),
  }));

  return { Player, BuskerPin };
}
