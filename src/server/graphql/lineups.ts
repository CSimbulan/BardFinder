import { randomInt } from "node:crypto";
import {
  ARTIST_SEARCH_MAX,
  artistProfileSchema,
  INVITE_CODE_LOOKUPS_PER_HOUR,
  LINEUP_INVITES_PER_DAY,
  LINEUP_MAX,
  LINEUP_NOTIFY_PER_DAY,
  LINEUP_REQUESTS_PER_DAY,
  normaliseInviteCode,
  setMinutesSchema,
  setStart,
} from "../../lib/artists";
import { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { managesEvent, syncHeadliner } from "../events/access";
import { announceShow, bandBack, bandLeaving, unannounce } from "../follows";
import { adminIds, emailNotice, notify } from "../notify";
import { hitLimit } from "../rate-limit";
import { torontoDayRange } from "../venues/queries";
import { asPlayer, isAdmin, limitMessage, requireAdmin } from "./access";
import type { Builder } from "./builder";
import type { Context } from "./context";
import { badInput, notFound, parse, requireUserId } from "./errors";
import { LISTED_EVENT, parseLinks, type addEventSchema } from "./events";
import { showDay, showTime } from "../../lib/events";

// Artist profiles and show lineups. A profile is public (name, genre, bio, music links) and never
// says which player made it. The organiser of a player-made show invites artists, or shares the
// show's invite code so bands can ask to join; either way the band is on the lineup only once both
// sides have said yes. Declined invites and requests are deleted.

type Tx = Prisma.TransactionClient;
type EventTypes = ReturnType<typeof addEventSchema>;

const DAY_MS = 24 * 60 * 60_000;
/** Bands a player can follow a day, to stop scripted mass-following. */
const FOLLOWS_PER_DAY = 200;
/** Letters and digits that can't be mistaken for each other (no 0/O, 1/I/L). */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newInviteCode = () =>
  Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

/**
 * Tell a band's owner a player followed it. Once a day per follower, so tapping Follow and
 * Unfollow over and over doesn't fill their Inbox.
 */
async function tellBandOfFollower(
  artist: { id: string; name: string; userId: string },
  userId: string,
) {
  const follower = await db().profile.findUnique({
    where: { userId },
    select: { playerName: true },
  });
  const title = `${follower?.playerName || "A player"} followed ${artist.name}`;
  const link = `/artists/${artist.id}`;
  const recent = await db().notification.count({
    where: {
      userId: artist.userId,
      kind: "NEW_FOLLOWER",
      title,
      link,
      createdAt: { gt: new Date(Date.now() - DAY_MS) },
    },
  });
  if (recent) return;
  await notify([artist.userId], {
    kind: "NEW_FOLLOWER",
    title,
    body: "They'll hear when your band plays or hosts a show.",
    link,
  });
}

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

/** The start of today in Toronto: shows from then on haven't happened yet. */
const startOfToday = () => torontoDayRange().gte;

/** Profiles anyone may see. */
const SHOWN_ARTIST: Prisma.ArtistProfileWhereInput = { hidden: false };

/** Listed shows a band plays (confirmed on the lineup) or hosts (its player put it on). */
const bandShows = (artistId: string): Prisma.EventWhereInput => ({
  ...LISTED_EVENT,
  OR: [
    { lineup: { some: { artistId, status: "CONFIRMED" } } },
    { createdBy: { artistProfile: { id: artistId } } },
  ],
});

/** Why a show's lineup can't change any more, or null while it can. */
function lineupClosed(event: { status: string; startsAt: Date }) {
  if (event.status === "CANCELLED") return "This show was cancelled";
  if (event.status === "HIDDEN") return "An admin took this show down";
  if (event.startsAt < startOfToday()) return "This show has already happened";
  return null;
}

/**
 * A show whose lineup the signed-in player runs (its creator, whoever runs the venue, or an admin)
 * and can still change: player-made, not cancelled, hidden or over. Anything else is NOT_FOUND or
 * says why.
 */
async function organisedEvent(db_: Tx | ReturnType<typeof db>, userId: string, eventId: string) {
  const event = await db_.event.findFirst({ where: { id: eventId, source: "USER" } });
  if (!event || !(await managesEvent(db_, userId, event))) throw notFound("Event");
  const closed = lineupClosed(event);
  if (closed) throw badInput(closed);
  return event;
}

/** A lineup slot on a show the signed-in player runs. */
async function organisedSlot(tx: Tx, userId: string, slotId: string) {
  const slot = await tx.lineupSlot.findUnique({
    where: { id: slotId },
    include: { event: { select: { id: true, createdById: true, venueId: true } } },
  });
  if (!slot || !(await managesEvent(tx, userId, slot.event))) throw notFound("Lineup slot");
  await organisedEvent(tx, userId, slot.eventId);
  return slot;
}

/**
 * Who runs a show, for telling them about its lineup: its organiser and whoever runs its venue,
 * or every admin if neither is around. Never `except` (whoever made the change).
 */
async function showRunners(
  eventId: string,
  createdById: string | null,
  except: string,
  client: Tx | ReturnType<typeof db> = db(),
) {
  const event = await client.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { venue: { select: { ownerId: true } } },
  });
  const ids = [createdById, event.venue.ownerId].filter((id): id is string => !!id);
  const runners = ids.length ? ids : await adminIds(client === db() ? undefined : (client as Tx));
  return [...new Set(runners)].filter((id) => id !== except);
}

/** Notes that the running order or set times changed, so the organiser can tell the bands. */
const markLineupChanged = (tx: Tx, eventId: string) =>
  tx.event.update({ where: { id: eventId }, data: { lineupChangedAt: new Date() } });

/**
 * Where the next band to be confirmed goes: after everyone else. Called only as a band is
 * confirmed, so it also notes that the running order changed.
 */
async function nextPosition(tx: Tx, eventId: string) {
  const last = await tx.lineupSlot.aggregate({
    where: { eventId, status: "CONFIRMED" },
    _max: { position: true },
  });
  await markLineupChanged(tx, eventId);
  return (last._max.position ?? -1) + 1;
}

/** "1st", "2nd", "3rd", "4th", "11th", "12th" */
export function ordinal(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

type RunningSlot = {
  artistId: string;
  name: string;
  setStartsAt: Date | null;
  setMinutes: number | null;
};

/** "8:30 PM, 45 min", "8:30 PM", "45 min" or "no set time yet" */
function setSummary(slot: { setStartsAt: Date | null; setMinutes: number | null }) {
  const parts = [
    slot.setStartsAt && showTime(slot.setStartsAt),
    slot.setMinutes && `${slot.setMinutes} min`,
  ];
  return parts.filter(Boolean).join(", ") || "no set time yet";
}

/**
 * The notice a band gets with the new lineup: where they play, then the whole running order.
 * Exported for tests.
 */
export function lineupNotice(
  show: { id: string; title: string; startsAt: Date },
  order: RunningSlot[],
  artistId: string,
) {
  const at = order.findIndex((s) => s.artistId === artistId);
  const mine = order[at]!;
  const when =
    mine.setStartsAt && mine.setMinutes
      ? `, at ${showTime(mine.setStartsAt)} for ${mine.setMinutes} min`
      : mine.setStartsAt
        ? `, at ${showTime(mine.setStartsAt)}`
        : mine.setMinutes
          ? `, for ${mine.setMinutes} min`
          : ". No set time yet";
  const list = order.map(
    (s, i) => `${i + 1}. ${s.name}${i === at ? " (you)" : ""}: ${setSummary(s)}`,
  );
  return {
    kind: "LINEUP" as const,
    title: `Lineup update for ${show.title}`,
    body: [
      `The organiser changed the lineup for ${showDay(show.startsAt, { comma: true })}. You play ${ordinal(at + 1)} of ${order.length}${when}.`,
      "",
      "Running order:",
      ...list,
    ].join("\n"),
    link: `/event/${show.id}`,
  };
}

/** Bands on the lineup or invited: the lineup is full at LINEUP_MAX. */
async function lineupFull(tx: Tx, eventId: string) {
  const taken = await tx.lineupSlot.count({
    where: { eventId, status: { in: ["CONFIRMED", "INVITED"] } },
  });
  return taken >= LINEUP_MAX;
}

const fullMessage = `The lineup is full (${LINEUP_MAX} bands)`;

/** Locks a show's row so two changes to its lineup happen one after the other. */
const lockEvent = (tx: Tx, eventId: string) =>
  tx.$executeRaw`SELECT 1 FROM "Event" WHERE id = ${eventId} FOR UPDATE`;

/** The organiser's or the artist's view: true when the signed-in player owns this profile. */
const ownsArtist = (artist: { userId: string }, ctx: Context) =>
  ctx.userId !== null && artist.userId === ctx.userId;

export function addLineupSchema(builder: Builder, { ArtistLinksRef }: EventTypes) {
  const LineupStatus = builder.enumType("LineupStatus", {
    values: {
      INVITED: { description: "The organiser invited the band; they haven't answered." },
      REQUESTED: {
        description: "The band asked with the invite code; the organiser hasn't answered.",
      },
      CONFIRMED: { description: "On the lineup." },
    } as const,
  });

  type VenuePlayed = { venueId: string; name: string; shows: number; lastAt: Date };
  const VenuePlayedRef = builder.objectRef<VenuePlayed>("VenuePlayed").implement({
    description: "A venue a band has played or hosted at, and how often.",
    fields: (t) => ({
      venueId: t.exposeID("venueId"),
      name: t.exposeString("name"),
      shows: t.exposeInt("shows"),
      lastAt: t.expose("lastAt", { type: "DateTime", description: "Their latest show there." }),
    }),
  });

  builder.prismaObject("ArtistProfile", {
    description: "An artist or band's public page. Never says which player made it.",
    fields: (t) => ({
      id: t.exposeID("id"),
      name: t.exposeString("name"),
      genre: t.exposeString("genre"),
      bio: t.exposeString("bio", { nullable: true }),
      links: t.field({ type: ArtistLinksRef, resolve: (a) => parseLinks(a.links) }),
      hidden: t.exposeBoolean("hidden", {
        description: "Taken down by an admin (only its owner and admins can still open it).",
      }),
      mine: t.boolean({ resolve: (a, _args, ctx) => ownsArtist(a, ctx) }),
      followerCount: t.int({
        description: "How many players follow them.",
        resolve: (a) => db().artistFollow.count({ where: { artistId: a.id } }),
      }),
      followedByMe: t.boolean({
        description: "Whether the signed-in player follows them.",
        resolve: async (a, _args, ctx) =>
          ctx.userId !== null &&
          (await db().artistFollow.count({ where: { artistId: a.id, userId: ctx.userId } })) > 0,
      }),
      upcomingShows: t.prismaField({
        type: ["Event"],
        description:
          "Listed shows from today on that they play or host, earliest first (the first is their next show).",
        resolve: (query, artist) =>
          db().event.findMany({
            ...query,
            where: { ...bandShows(artist.id), startsAt: { gte: startOfToday() } },
            orderBy: [{ startsAt: "asc" }, { id: "asc" }],
            take: 20,
          }),
      }),
      pastShows: t.prismaField({
        type: ["Event"],
        description: "Their last 10 shows they played or hosted, latest first.",
        resolve: (query, artist) =>
          db().event.findMany({
            ...query,
            where: { ...bandShows(artist.id), startsAt: { lt: startOfToday() } },
            orderBy: [{ startsAt: "desc" }, { id: "asc" }],
            take: 10,
          }),
      }),
      pastShowCount: t.int({
        description: "How many listed shows they've played or hosted, before today.",
        resolve: (artist) =>
          db().event.count({
            where: { ...bandShows(artist.id), startsAt: { lt: startOfToday() } },
          }),
      }),
      venuesPlayed: t.field({
        type: [VenuePlayedRef],
        description:
          "The venues they've played or hosted at before today, most shows first (at most 8).",
        resolve: async (artist) => {
          const rows = await db().event.groupBy({
            by: ["venueId"],
            where: { ...bandShows(artist.id), startsAt: { lt: startOfToday() } },
            _count: { _all: true },
            _max: { startsAt: true },
          });
          rows.sort(
            (a, b) =>
              b._count._all - a._count._all || +(b._max.startsAt ?? 0) - +(a._max.startsAt ?? 0),
          );
          const top = rows.slice(0, 8);
          const venues = await db().venue.findMany({
            where: { id: { in: top.map((r) => r.venueId) } },
            select: { id: true, name: true },
          });
          return top.flatMap((r) => {
            const venue = venues.find((v) => v.id === r.venueId);
            return venue
              ? [
                  {
                    venueId: venue.id,
                    name: venue.name,
                    shows: r._count._all,
                    lastAt: r._max.startsAt!,
                  },
                ]
              : [];
          });
        },
      }),
      invites: t.prismaField({
        type: ["LineupSlot"],
        nullable: true,
        description: "Its owner only: shows that invited them and wait for an answer.",
        resolve: (query, artist, _args, ctx) =>
          ownsArtist(artist, ctx)
            ? db().lineupSlot.findMany({
                ...query,
                where: {
                  artistId: artist.id,
                  status: "INVITED",
                  event: {
                    status: { in: ["ACTIVE", "PENDING"] },
                    startsAt: { gte: startOfToday() },
                  },
                },
                orderBy: { createdAt: "asc" },
              })
            : null,
      }),
      requests: t.prismaField({
        type: ["LineupSlot"],
        nullable: true,
        description: "Its owner only: shows they asked to join that haven't answered yet.",
        resolve: (query, artist, _args, ctx) =>
          ownsArtist(artist, ctx)
            ? db().lineupSlot.findMany({
                ...query,
                where: {
                  artistId: artist.id,
                  status: "REQUESTED",
                  event: {
                    status: { in: ["ACTIVE", "PENDING"] },
                    startsAt: { gte: startOfToday() },
                  },
                },
                orderBy: { createdAt: "asc" },
              })
            : null,
      }),
    }),
  });

  builder.prismaObject("LineupSlot", {
    description: "A band on a show's lineup, or invited, or asking to be.",
    fields: (t) => ({
      id: t.exposeID("id"),
      status: t.expose("status", { type: LineupStatus }),
      position: t.exposeInt("position", { description: "Running order: lower plays first." }),
      setStartsAt: t.expose("setStartsAt", { type: "DateTime", nullable: true }),
      setMinutes: t.exposeInt("setMinutes", { nullable: true }),
      artist: t.relation("artist"),
      event: t.relation("event"),
    }),
  });

  builder.prismaObjectFields("Event", (t) => ({
    lineup: t.relation("lineup", {
      description: "The confirmed bands, in running order.",
      query: {
        where: { status: "CONFIRMED", artist: SHOWN_ARTIST },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      },
    }),
    lineupWaiting: t.prismaField({
      type: ["LineupSlot"],
      nullable: true,
      description: "Whoever runs the show only: bands invited, and bands asking to join.",
      resolve: async (query, event, _args, ctx) =>
        (await managesEvent(db(), ctx.userId, event))
          ? db().lineupSlot.findMany({
              ...query,
              where: { eventId: event.id, status: { in: ["INVITED", "REQUESTED"] } },
              orderBy: { createdAt: "asc" },
            })
          : null,
    }),
    inviteCode: t.string({
      nullable: true,
      description: "Whoever runs the show only: the code bands use to ask to join the lineup.",
      resolve: async (event, _args, ctx) =>
        (await managesEvent(db(), ctx.userId, event)) ? event.inviteCode : null,
    }),
    lineupChangesUnsent: t.boolean({
      description:
        "Whoever runs the show only: the running order or set times changed since the bands were last told.",
      resolve: async (event, _args, ctx) =>
        event.lineupChangedAt !== null && (await managesEvent(db(), ctx.userId, event)),
    }),
    canManageLineup: t.boolean({
      description:
        "Whether the signed-in player can change this show's lineup (its creator, whoever runs the venue, or an admin).",
      resolve: async (event, _args, ctx) =>
        event.source === "USER" &&
        lineupClosed(event) === null &&
        (await managesEvent(db(), ctx.userId, event)),
    }),
  }));

  const ArtistProfileInput = builder.inputType("ArtistProfileInput", {
    fields: (t) => ({
      name: t.string({ required: true }),
      genre: t.string({ required: true }),
      bio: t.string(),
      spotify: t.string(),
      appleMusic: t.string(),
      bandcamp: t.string(),
      soundcloud: t.string(),
      instagram: t.string(),
      website: t.string(),
    }),
  });

  builder.queryFields((t) => ({
    myArtistProfile: t.prismaField({
      type: "ArtistProfile",
      nullable: true,
      description: "The signed-in player's artist profile, if they made one.",
      resolve: (query, _root, _args, ctx) =>
        ctx.userId
          ? db().artistProfile.findUnique({ ...query, where: { userId: ctx.userId } })
          : null,
    }),
    artistProfile: t.prismaField({
      type: "ArtistProfile",
      nullable: true,
      description: "An artist's page. Hidden ones only for their owner and admins.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const artist = await db().artistProfile.findUnique({ ...query, where: { id: String(id) } });
        if (!artist) return null;
        if (artist.hidden && !ownsArtist(artist, ctx) && !(await isAdmin(ctx))) return null;
        return artist;
      },
    }),
    followedArtists: t.prismaField({
      type: ["ArtistProfile"],
      description:
        "Bands the signed-in player follows, A to Z. Ones an admin took down are included (hidden).",
      resolve: (query, _root, _args, ctx) =>
        ctx.userId
          ? db().artistProfile.findMany({
              ...query,
              where: { followers: { some: { userId: ctx.userId } } },
              orderBy: { name: "asc" },
            })
          : [],
    }),
    artistProfilesNamed: t.prismaField({
      type: ["ArtistProfile"],
      description:
        "Profiles with exactly this name (names aren't reserved, so there can be several).",
      args: { name: t.arg.string({ required: true }) },
      resolve: (query, _root, { name }) =>
        db().artistProfile.findMany({
          ...query,
          where: { ...SHOWN_ARTIST, name: { equals: name.trim(), mode: "insensitive" } },
          orderBy: { createdAt: "asc" },
          take: 10,
        }),
    }),
    searchArtists: t.prismaField({
      type: ["ArtistProfile"],
      description: `Profiles whose name contains the text (2 letters or more), at most ${ARTIST_SEARCH_MAX}.`,
      args: { text: t.arg.string({ required: true }) },
      resolve: (query, _root, { text }, ctx) => {
        requireUserId(ctx);
        const typed = text.trim();
        if (typed.length < 2) return [];
        return db().artistProfile.findMany({
          ...query,
          where: { ...SHOWN_ARTIST, name: { contains: typed, mode: "insensitive" } },
          orderBy: { name: "asc" },
          take: ARTIST_SEARCH_MAX,
        });
      },
    }),
    eventByInviteCode: t.prismaField({
      type: "Event",
      nullable: true,
      description: "The upcoming show with this lineup invite code, or null.",
      args: { code: t.arg.string({ required: true }) },
      resolve: async (query, _root, { code }, ctx) => {
        const userId = requireUserId(ctx);
        const inviteCode = normaliseInviteCode(code);
        if (!inviteCode) throw badInput("Invite codes are 6 letters and numbers");
        if (await hitLimit(`invite-code:${userId}`, INVITE_CODE_LOOKUPS_PER_HOUR, 60 * 60_000)) {
          throw badInput("That's a lot of codes. Try again in an hour.");
        }
        return db().event.findFirst({
          ...query,
          where: {
            inviteCode,
            status: { in: ["ACTIVE", "PENDING"] },
            startsAt: { gte: startOfToday() },
          },
        });
      },
    }),
    hiddenArtists: t.prismaField({
      type: ["ArtistProfile"],
      description: "Admins: profiles taken down, to put back.",
      resolve: async (query, _root, _args, ctx) => {
        await requireAdmin(ctx);
        return db().artistProfile.findMany({
          ...query,
          where: { hidden: true },
          orderBy: { updatedAt: "desc" },
        });
      },
    }),
  }));

  builder.mutationFields((t) => ({
    saveArtistProfile: t.prismaField({
      type: "ArtistProfile",
      description: "Make or change the signed-in player's artist profile (one each).",
      args: { input: t.arg({ type: ArtistProfileInput, required: true }) },
      resolve: async (query, _root, { input }, ctx) => {
        const userId = requireUserId(ctx);
        const profile = parse(artistProfileSchema, input);
        const id = await asPlayer(userId, "make an artist profile", async (tx) => {
          const saved = await tx.artistProfile.upsert({
            where: { userId },
            create: { userId, ...profile },
            update: profile,
            select: { id: true },
          });
          return saved.id;
        });
        return db().artistProfile.findUniqueOrThrow({ ...query, where: { id } });
      },
    }),
    followArtist: t.prismaField({
      type: "ArtistProfile",
      description: `Follow a band, to hear when it plays or hosts a show (at most ${FOLLOWS_PER_DAY} a day).`,
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const userId = requireUserId(ctx);
        const artist = await db().artistProfile.findFirst({
          where: { id: String(id), ...SHOWN_ARTIST },
        });
        if (!artist) throw notFound("Artist");
        if (artist.userId === userId) throw badInput("That's your own band");
        const already = await db().artistFollow.findUnique({
          where: { userId_artistId: { userId, artistId: artist.id } },
        });
        if (!already) {
          if (await hitLimit(`follow:${userId}`, FOLLOWS_PER_DAY, DAY_MS)) {
            throw badInput(limitMessage(FOLLOWS_PER_DAY, "follow bands"));
          }
          const added = await db().artistFollow.createMany({
            data: [{ userId, artistId: artist.id }],
            skipDuplicates: true,
          });
          if (added.count) await tellBandOfFollower(artist, userId);
        }
        return db().artistProfile.findUniqueOrThrow({ ...query, where: { id: artist.id } });
      },
    }),
    unfollowArtist: t.prismaField({
      type: "ArtistProfile",
      nullable: true,
      description: "Stop following a band. Returns it, or null if it's gone.",
      args: { id: t.arg.id({ required: true }) },
      resolve: async (query, _root, { id }, ctx) => {
        const userId = requireUserId(ctx);
        await db().artistFollow.deleteMany({ where: { userId, artistId: String(id) } });
        return db().artistProfile.findUnique({ ...query, where: { id: String(id) } });
      },
    }),
    deleteArtistProfile: t.boolean({
      description: "Delete the signed-in player's artist profile, and take it off every lineup.",
      resolve: async (_root, _args, ctx) => {
        const userId = requireUserId(ctx);
        await db().$transaction(async (tx) => {
          const artist = await tx.artistProfile.findUnique({ where: { userId } });
          if (!artist) throw notFound("Artist profile");
          // Its followers and the organisers of its upcoming shows hear it's gone.
          await bandLeaving(tx, artist.id, "deleted");
          await tx.artistProfile.delete({ where: { id: artist.id } });
        });
        return true;
      },
    }),
    setArtistHidden: t.prismaField({
      type: "ArtistProfile",
      description:
        "Admins: take a profile down (off searches, lineups and its page), or put it back.",
      args: { id: t.arg.id({ required: true }), hidden: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { id, hidden }, ctx) => {
        await requireAdmin(ctx);
        const exists = await db().artistProfile.findUnique({ where: { id: String(id) } });
        if (!exists) throw notFound("Artist profile");
        if (exists.hidden === hidden) {
          return db().artistProfile.findUniqueOrThrow({ ...query, where: { id: String(id) } });
        }
        // Followers and organisers hear it's been taken down, or that it's back.
        if (hidden) await bandLeaving(db(), exists.id, "hidden");
        const done = await db().artistProfile.update({
          ...query,
          where: { id: String(id) },
          data: { hidden },
        });
        if (!hidden) await bandBack(db(), exists.id);
        return done;
      },
    }),

    newEventInviteCode: t.prismaField({
      type: "Event",
      description:
        "Organisers: make the code bands use to ask to join the lineup, or replace it (the old one stops working).",
      args: { eventId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { eventId }, ctx) => {
        const userId = requireUserId(ctx);
        await organisedEvent(db(), userId, String(eventId));
        for (let attempt = 0; ; attempt++) {
          try {
            return await db().event.update({
              ...query,
              where: { id: String(eventId) },
              data: { inviteCode: newInviteCode() },
            });
          } catch (err) {
            if (!isUniqueViolation(err) || attempt >= 4) throw err;
          }
        }
      },
    }),
    inviteToLineup: t.prismaField({
      type: "Event",
      description: `Organisers: invite an artist to the lineup (at most ${LINEUP_INVITES_PER_DAY} a day). Your own profile goes straight on.`,
      args: { eventId: t.arg.id({ required: true }), artistId: t.arg.id({ required: true }) },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        const eventId = String(args.eventId);
        const artistId = String(args.artistId);
        let invited = null as string | null;
        await db().$transaction(async (tx) => {
          await lockEvent(tx, eventId);
          await organisedEvent(tx, userId, eventId);
          const artist = await tx.artistProfile.findFirst({
            where: { id: artistId, ...SHOWN_ARTIST },
          });
          if (!artist) throw notFound("Artist");
          const existing = await tx.lineupSlot.findUnique({
            where: { eventId_artistId: { eventId, artistId } },
          });
          if (existing?.status === "CONFIRMED") throw badInput("They're already on the lineup");
          if (existing?.status === "INVITED") throw badInput("You already invited them");
          if (existing) {
            // They asked to join: inviting them says yes.
            await tx.lineupSlot.update({
              where: { id: existing.id },
              data: {
                status: "CONFIRMED",
                position: await nextPosition(tx, eventId),
                respondedAt: new Date(),
              },
            });
            return;
          }
          if (await lineupFull(tx, eventId)) throw badInput(fullMessage);
          if (artist.userId === userId) {
            await tx.lineupSlot.create({
              data: {
                eventId,
                artistId,
                status: "CONFIRMED",
                position: await nextPosition(tx, eventId),
                respondedAt: new Date(),
              },
            });
            return;
          }
          if (await hitLimit(`lineup-invite:${userId}`, LINEUP_INVITES_PER_DAY, DAY_MS)) {
            throw badInput(limitMessage(LINEUP_INVITES_PER_DAY, "invite bands"));
          }
          await tx.lineupSlot.create({ data: { eventId, artistId, status: "INVITED" } });
          invited = artist.userId;
        });
        await syncHeadliner(db(), eventId);
        await announceShow(db(), eventId);
        if (invited) {
          // The invite waits in their Inbox (myLineupInvites); this emails them too.
          const show = await db().event.findUniqueOrThrow({
            where: { id: eventId },
            select: { title: true, venue: { select: { name: true } } },
          });
          void emailNotice([invited], {
            kind: "LINEUP",
            title: `You're invited to play ${show.title}`,
            body: `At ${show.venue.name}. Accept or decline in your Inbox.`,
            link: "/inbox",
          });
        }
        return db().event.findUniqueOrThrow({ ...query, where: { id: eventId } });
      },
    }),
    askToJoinLineup: t.prismaField({
      type: "Event",
      description: `Bands: ask to join a show's lineup with its invite code (at most ${LINEUP_REQUESTS_PER_DAY} a day). The organiser approves.`,
      args: { code: t.arg.string({ required: true }) },
      resolve: async (query, _root, { code }, ctx) => {
        const userId = requireUserId(ctx);
        const inviteCode = normaliseInviteCode(code);
        if (!inviteCode) throw badInput("Invite codes are 6 letters and numbers");
        let asked = null as { band: string; show: string; createdById: string | null } | null;
        const eventId = await asPlayer(userId, "join lineups", async (tx) => {
          const artist = await tx.artistProfile.findUnique({ where: { userId } });
          if (!artist) throw badInput("Make an artist profile first");
          if (artist.hidden) throw badInput("An admin took your artist profile down");
          const event = await tx.event.findFirst({
            where: {
              inviteCode,
              status: { in: ["ACTIVE", "PENDING"] },
              startsAt: { gte: startOfToday() },
            },
          });
          if (!event) throw badInput("No upcoming show has that code");
          await lockEvent(tx, event.id);
          const existing = await tx.lineupSlot.findUnique({
            where: { eventId_artistId: { eventId: event.id, artistId: artist.id } },
          });
          if (existing?.status === "CONFIRMED") throw badInput("You're already on the lineup");
          if (existing?.status === "REQUESTED") throw badInput("You already asked to join");
          const confirm = async () =>
            existing
              ? tx.lineupSlot.update({
                  where: { id: existing.id },
                  data: {
                    status: "CONFIRMED",
                    position: await nextPosition(tx, event.id),
                    respondedAt: new Date(),
                  },
                })
              : tx.lineupSlot.create({
                  data: {
                    eventId: event.id,
                    artistId: artist.id,
                    status: "CONFIRMED",
                    position: await nextPosition(tx, event.id),
                    respondedAt: new Date(),
                  },
                });
          // Invited already, or it's their own show: they're on.
          if (existing || event.createdById === userId) {
            if (!existing && (await lineupFull(tx, event.id))) throw badInput(fullMessage);
            await confirm();
            return event.id;
          }
          if (await lineupFull(tx, event.id)) throw badInput(fullMessage);
          if (await hitLimit(`lineup-request:${userId}`, LINEUP_REQUESTS_PER_DAY, DAY_MS)) {
            throw badInput(limitMessage(LINEUP_REQUESTS_PER_DAY, "ask to join lineups"));
          }
          await tx.lineupSlot.create({
            data: { eventId: event.id, artistId: artist.id, status: "REQUESTED" },
          });
          asked = { band: artist.name, show: event.title, createdById: event.createdById };
          return event.id;
        });
        await syncHeadliner(db(), eventId);
        await announceShow(db(), eventId);
        if (asked) {
          // The request waits in their Inbox (myLineupRequests); this emails them too.
          void emailNotice(await showRunners(eventId, asked.createdById, userId), {
            kind: "LINEUP",
            title: `${asked.band} wants to play ${asked.show}`,
            body: "They asked to join your lineup. Approve or decline in your Inbox.",
            link: "/inbox",
          });
        }
        return db().event.findUniqueOrThrow({ ...query, where: { id: eventId } });
      },
    }),
    respondToLineupInvite: t.boolean({
      description: "Bands: accept or decline an invite to a show's lineup.",
      args: { slotId: t.arg.id({ required: true }), accept: t.arg.boolean({ required: true }) },
      resolve: async (_root, { slotId, accept }, ctx) => {
        const userId = requireUserId(ctx);
        const eventId = await db().$transaction(async (tx) => {
          const slot = await tx.lineupSlot.findFirst({
            where: { id: String(slotId), status: "INVITED", artist: { userId } },
          });
          if (!slot) throw notFound("Invite");
          await lockEvent(tx, slot.eventId);
          if (!accept) {
            const [band, show] = await Promise.all([
              tx.artistProfile.findUniqueOrThrow({ where: { id: slot.artistId } }),
              tx.event.findUniqueOrThrow({
                where: { id: slot.eventId },
                select: { title: true, createdById: true },
              }),
            ]);
            if (show.createdById && show.createdById !== userId) {
              await notify(
                [show.createdById],
                {
                  kind: "LINEUP",
                  title: `${band.name} can't play ${show.title}`,
                  body: "They declined your invite. Invite another band from the lineup page.",
                  link: `/event/${slot.eventId}/lineup`,
                },
                { tx },
              );
            }
            await tx.lineupSlot.delete({ where: { id: slot.id } });
            return slot.eventId;
          }
          const event = await tx.event.findUniqueOrThrow({ where: { id: slot.eventId } });
          if (!["ACTIVE", "PENDING"].includes(event.status) || event.startsAt < startOfToday()) {
            throw badInput("This show isn't on any more");
          }
          const band = await tx.artistProfile.findUniqueOrThrow({ where: { id: slot.artistId } });
          if (event.createdById && event.createdById !== userId) {
            await notify(
              [event.createdById],
              {
                kind: "LINEUP",
                title: `${band.name} is playing ${event.title}`,
                body: "They said yes to your invite. Give them a set time on the lineup page.",
                link: `/event/${event.id}/lineup`,
              },
              { tx },
            );
          }
          await tx.lineupSlot.update({
            where: { id: slot.id },
            data: {
              status: "CONFIRMED",
              position: await nextPosition(tx, slot.eventId),
              respondedAt: new Date(),
            },
          });
          return slot.eventId;
        });
        await syncHeadliner(db(), eventId);
        await announceShow(db(), eventId);
        return true;
      },
    }),
    reviewLineupRequest: t.prismaField({
      type: "Event",
      description: "Organisers: approve or decline a band asking to join the lineup.",
      args: { slotId: t.arg.id({ required: true }), approve: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { slotId, approve }, ctx) => {
        const userId = requireUserId(ctx);
        const eventId = await db().$transaction(async (tx) => {
          const slot = await organisedSlot(tx, userId, String(slotId));
          if (slot.status !== "REQUESTED") throw notFound("Request");
          await lockEvent(tx, slot.eventId);
          const [band, show] = await Promise.all([
            tx.artistProfile.findUniqueOrThrow({ where: { id: slot.artistId } }),
            tx.event.findUniqueOrThrow({ where: { id: slot.eventId }, select: { title: true } }),
          ]);
          await notify(
            [band.userId],
            {
              kind: "LINEUP",
              title: approve
                ? `${band.name} is on the lineup for ${show.title}`
                : `${show.title} said no to ${band.name}`,
              body: approve
                ? "The organiser said yes to your request to play."
                : "The organiser can't fit you on this lineup.",
              link: `/event/${slot.eventId}`,
            },
            { tx },
          );
          if (!approve) {
            await tx.lineupSlot.delete({ where: { id: slot.id } });
          } else {
            if (await lineupFull(tx, slot.eventId)) throw badInput(fullMessage);
            await tx.lineupSlot.update({
              where: { id: slot.id },
              data: {
                status: "CONFIRMED",
                position: await nextPosition(tx, slot.eventId),
                respondedAt: new Date(),
              },
            });
          }
          return slot.eventId;
        });
        await syncHeadliner(db(), eventId);
        await announceShow(db(), eventId);
        return db().event.findUniqueOrThrow({ ...query, where: { id: eventId } });
      },
    }),
    removeFromLineup: t.boolean({
      description:
        "Organisers: take a band off the lineup or cancel an invite. Bands: leave a lineup or take back a request.",
      args: { slotId: t.arg.id({ required: true }) },
      resolve: async (_root, { slotId }, ctx) => {
        const userId = requireUserId(ctx);
        const slot = await db().lineupSlot.findUnique({
          where: { id: String(slotId) },
          include: {
            artist: { select: { userId: true } },
            event: {
              select: { id: true, createdById: true, venueId: true, status: true, startsAt: true },
            },
          },
        });
        if (
          !slot ||
          (slot.artist.userId !== userId && !(await managesEvent(db(), userId, slot.event)))
        ) {
          throw notFound("Lineup slot");
        }
        const closed = lineupClosed(slot.event);
        if (closed) throw badInput(closed);
        await db().$transaction(async (tx) => {
          await tx.lineupSlot.delete({ where: { id: slot.id } });
          if (slot.status !== "CONFIRMED") return; // invites and requests go quietly
          await markLineupChanged(tx, slot.eventId);
          await unannounce(tx, slot.eventId, slot.artistId);
          const [band, show] = await Promise.all([
            tx.artistProfile.findUniqueOrThrow({
              where: { id: slot.artistId },
              select: { name: true },
            }),
            tx.event.findUniqueOrThrow({ where: { id: slot.eventId }, select: { title: true } }),
          ]);
          if (slot.artist.userId === userId) {
            // The band left: tell whoever runs the show.
            await notify(
              await showRunners(slot.eventId, slot.event.createdById, userId, tx),
              {
                kind: "LINEUP",
                title: `${band.name} left the lineup for ${show.title}`,
                body: "They can't play any more. Invite another band from the lineup page.",
                link: `/event/${slot.eventId}/lineup`,
              },
              { tx, email: true },
            );
          } else {
            await notify(
              [slot.artist.userId],
              {
                kind: "LINEUP",
                title: `${band.name} is off the lineup for ${show.title}`,
                body: "The organiser took you off the lineup. Ask them if that's a mistake.",
                link: `/event/${slot.eventId}`,
              },
              { tx, email: true },
            );
          }
        });
        await syncHeadliner(db(), slot.eventId);
        return true;
      },
    }),
    moveLineupSlot: t.prismaField({
      type: "Event",
      description: "Organisers: move a band one place earlier or later in the running order.",
      args: { slotId: t.arg.id({ required: true }), earlier: t.arg.boolean({ required: true }) },
      resolve: async (query, _root, { slotId, earlier }, ctx) => {
        const userId = requireUserId(ctx);
        const eventId = await db().$transaction(async (tx) => {
          const slot = await organisedSlot(tx, userId, String(slotId));
          if (slot.status !== "CONFIRMED") throw badInput("Only bands on the lineup have a place");
          await lockEvent(tx, slot.eventId);
          const order = await tx.lineupSlot.findMany({
            where: { eventId: slot.eventId, status: "CONFIRMED" },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: { id: true },
          });
          const at = order.findIndex((s) => s.id === slot.id);
          const to = earlier ? at - 1 : at + 1;
          if (to < 0 || to >= order.length) return slot.eventId;
          [order[at], order[to]] = [order[to]!, order[at]!];
          // Renumber 0..n so the order stays simple.
          for (const [position, { id }] of order.entries()) {
            await tx.lineupSlot.update({ where: { id }, data: { position } });
          }
          await markLineupChanged(tx, slot.eventId);
          return slot.eventId;
        });
        await syncHeadliner(db(), eventId);
        await announceShow(db(), eventId);
        return db().event.findUniqueOrThrow({ ...query, where: { id: eventId } });
      },
    }),
    setLineupSetTime: t.prismaField({
      type: "Event",
      description:
        'Organisers: a band\'s set time ("HH:MM", between doors and the end of the show) and length in minutes. Null clears either.',
      args: {
        slotId: t.arg.id({ required: true }),
        startTime: t.arg.string(),
        minutes: t.arg.int(),
      },
      resolve: async (query, _root, { slotId, startTime, minutes }, ctx) => {
        const userId = requireUserId(ctx);
        const eventId = await db().$transaction(async (tx) => {
          const slot = await organisedSlot(tx, userId, String(slotId));
          if (slot.status !== "CONFIRMED")
            throw badInput("Only bands on the lineup have set times");
          const event = await tx.event.findUniqueOrThrow({ where: { id: slot.eventId } });
          const setMinutes = minutes == null ? null : parse(setMinutesSchema, minutes);
          let setStartsAt: Date | null = null;
          if (startTime) {
            const result = setStart(event, startTime, setMinutes);
            if ("error" in result) throw badInput(result.error);
            setStartsAt = result.at;
          }
          if (
            slot.setStartsAt?.getTime() !== setStartsAt?.getTime() ||
            slot.setMinutes !== setMinutes
          ) {
            await tx.lineupSlot.update({
              where: { id: slot.id },
              data: { setStartsAt, setMinutes },
            });
            await markLineupChanged(tx, slot.eventId);
          }
          return slot.eventId;
        });
        await syncHeadliner(db(), eventId);
        await announceShow(db(), eventId);
        return db().event.findUniqueOrThrow({ ...query, where: { id: eventId } });
      },
    }),
    notifyLineupChange: t.prismaField({
      type: "Event",
      description: `Organisers: send every band on the lineup the new running order and set times, as an Inbox notice and an email (at most ${LINEUP_NOTIFY_PER_DAY} times a day per show).`,
      args: { eventId: t.arg.id({ required: true }) },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        const eventId = String(args.eventId);
        await db().$transaction(async (tx) => {
          await lockEvent(tx, eventId);
          const event = await organisedEvent(tx, userId, eventId);
          if (!event.lineupChangedAt) throw badInput("The bands already have the latest lineup");
          const slots = await tx.lineupSlot.findMany({
            where: { eventId, status: "CONFIRMED", artist: SHOWN_ARTIST },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: {
              artistId: true,
              setStartsAt: true,
              setMinutes: true,
              artist: { select: { name: true, userId: true } },
            },
          });
          const order = slots.map((s) => ({
            artistId: s.artistId,
            name: s.artist.name,
            setStartsAt: s.setStartsAt,
            setMinutes: s.setMinutes,
          }));
          // Whoever pressed the button knows already, even when they're one of the bands.
          const bands = slots.filter((s) => s.artist.userId !== userId);
          if (
            bands.length &&
            (await hitLimit(`lineup-notify:${eventId}`, LINEUP_NOTIFY_PER_DAY, DAY_MS))
          ) {
            throw badInput(limitMessage(LINEUP_NOTIFY_PER_DAY, "notify the bands"));
          }
          for (const band of bands) {
            await notify([band.artist.userId], lineupNotice(event, order, band.artistId), {
              tx,
              email: true,
            });
          }
          await tx.event.update({ where: { id: eventId }, data: { lineupChangedAt: null } });
        });
        return db().event.findUniqueOrThrow({ ...query, where: { id: eventId } });
      },
    }),
  }));
}
