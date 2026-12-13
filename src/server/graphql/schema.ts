import { GraphQLScalarType, Kind, lexicographicSortSchema } from "graphql";
import { venuePoints } from "../../lib/venues";
import { db } from "../db/client";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import { addAdminSchema } from "./admin";
import { createBuilder } from "./builder";
import { addEventSchema } from "./events";
import { addInboxSchema } from "./inbox";
import { addLineupSchema } from "./lineups";
import { addLocationSchema } from "./location";
import { addPlayerSchema } from "./player";
import { addPointsSchema } from "./points";
import { addPlacesSchema } from "./places";
import { addOneOffSchema } from "./one-offs";
import { addHostingSchema } from "./hosting";
import { addTicketSchema } from "./tickets";
import { addHandleSchema } from "./handles";
import { addSearchSchema } from "./search";
import { addSocialSchema } from "./social";
import { addSupportSchema } from "./support";
import { addVenueSchema } from "./venues";

/**
 * The whole API. Reads go through Prisma (relations batched by the Pothos Prisma plugin); every
 * write is a mutation that checks its own rules on the server. Nothing here returns another
 * user's account email (admins see only the contact email a player typed into a venue claim).
 */
export function buildSchema() {
  const builder = createBuilder();

  builder.addScalarType(
    "DateTime",
    new GraphQLScalarType({
      name: "DateTime",
      description: "A moment in time, as an ISO 8601 string in UTC.",
      serialize: (value) => (value instanceof Date ? value : new Date(String(value))).toISOString(),
      parseValue: (value) => new Date(String(value)),
      parseLiteral: (ast) => (ast.kind === Kind.STRING ? new Date(ast.value) : null),
    }),
  );

  // What other people may see of a player: no email here, ever.
  builder.prismaObject("Profile", {
    description: "A player's public profile.",
    fields: (t) => ({
      playerName: t.exposeString("playerName", {
        description: "The name other players see. Doesn't have to be unique.",
      }),
      friendCode: t.exposeString("friendCode", {
        description: "Short code friends use to find each other.",
      }),
      characterCreated: t.exposeBoolean("characterCreated"),
      points: t.exposeInt("points"),
      coins: t.exposeInt("coins"),
      xp: t.int({
        description: "Experience; never spent. A level is every 500.",
        // 0 until the database has the xp column, so an older database still loads the player.
        resolve: (p) => (p as { xp?: number | null }).xp ?? 0,
      }),
      level: t.exposeInt("level"),
    }),
  });

  // The signed-in user's own account (the User model, exposed only to themselves as Me).
  builder.prismaObject("User", {
    name: "Me",
    description: "The signed-in user.",
    fields: (t) => ({
      id: t.exposeID("id"),
      email: t.exposeString("email"),
      username: t.exposeString("username", {
        description: "Their sign-in name. Only they see it (players see Profile.playerName).",
      }),
      emailVerified: t.boolean({ resolve: (user) => user.emailVerifiedAt !== null }),
      isAdmin: t.boolean({ resolve: (user) => user.role === "ADMIN" }),
      isHelper: t.boolean({
        description: "A helper: can use the admin tools to look, flag and hide. Never an admin.",
        resolve: (user) => user.role === "HELPER",
      }),
      profile: t.relation("profile", { nullable: true }),
    }),
  });

  // Venue details are public. The QR code's secret (qrToken) is deliberately not a field.
  builder.prismaObject("Venue", {
    description: "A place with live music.",
    fields: (t) => ({
      id: t.exposeID("id"),
      name: t.exposeString("name"),
      latitude: t.exposeFloat("latitude"),
      longitude: t.exposeFloat("longitude"),
      venueType: t.exposeString("venueType", {
        description:
          "bar, pub, club, music_venue, concert_hall, theater, restaurant, cafe, outdoor_space or other.",
      }),
      address: t.exposeString("address", { nullable: true }),
      phone: t.exposeString("phone", { nullable: true }),
      website: t.exposeString("website", { nullable: true }),
      instagram: t.exposeString("instagram", { nullable: true, description: "As @handle." }),
      hours: t.string({
        nullable: true,
        description:
          "Opening hours in OpenStreetMap's opening_hours format. Hours the owner entered win.",
        resolve: (venue) => venue.hoursOverride ?? venue.openingHours,
      }),
      isSupporter: t.exposeBoolean("isSupporter"),
      specialOffers: t.exposeStringList("specialOffers"),
      points: t.int({
        description: "What a check-in here earns.",
        resolve: (venue) => venuePoints(venue),
      }),
      fromOpenStreetMap: t.boolean({
        description: "Whether the details come from OpenStreetMap (which needs a credit).",
        resolve: (venue) => venue.osmType !== null,
      }),
    }),
  });

  builder.prismaObject("Event", {
    description: "A show at a venue.",
    fields: (t) => ({
      id: t.exposeID("id"),
      venueId: t.exposeID("venueId"),
      title: t.exposeString("title"),
      artistName: t.exposeString("artistName"),
      startsAt: t.expose("startsAt", { type: "DateTime" }),
      genres: t.exposeStringList("genres"),
    }),
  });

  builder.queryType({
    fields: (t) => ({
      me: t.prismaField({
        type: "User",
        nullable: true,
        description: "The signed-in user, or null when signed out.",
        resolve: (query, _root, _args, ctx) =>
          ctx.userId ? db().user.findUnique({ ...query, where: { id: ctx.userId } }) : null,
      }),
      venue: t.prismaField({
        type: "Venue",
        nullable: true,
        description:
          "A venue, or null when there's none with this id or it's hidden (admins see hidden ones).",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (query, _root, { id }, ctx) => {
          const venue = await db().venue.findUnique({ ...query, where: { id } });
          if (!venue || (venue.active && !venue.hidden && venue.approved)) return venue;
          if (!venue.hidden || !ctx.userId) return null;
          const user = await db().user.findUnique({
            where: { id: ctx.userId },
            select: { role: true },
          });
          return user?.role === "ADMIN" ? venue : null;
        },
      }),
      eventsToday: t.prismaField({
        type: ["Event"],
        description: "Shows starting today (Toronto's date) at visible venues, earliest first.",
        resolve: (query) =>
          db().event.findMany({
            ...query,
            where: { status: "ACTIVE", startsAt: torontoDayRange(), venue: VISIBLE_VENUE },
            orderBy: { startsAt: "asc" },
          }),
      }),
    }),
  });

  builder.mutationType({ description: "Every change goes through one of these." });
  const playerTypes = addPlayerSchema(builder);
  const eventTypes = addEventSchema(builder);
  const pointsTypes = addPointsSchema(builder);
  addVenueSchema(builder, addOneOffSchema(builder));
  const socialTypes = addSocialSchema(builder, playerTypes, pointsTypes);
  const inboxTypes = addInboxSchema(builder, socialTypes);
  addSupportSchema(builder, socialTypes, inboxTypes);
  addLocationSchema(builder, socialTypes);
  addLineupSchema(builder, eventTypes);
  addSearchSchema(builder);
  addPlacesSchema(builder);
  addHostingSchema(builder);
  addTicketSchema(builder);
  addHandleSchema(builder);
  addAdminSchema(builder);

  return lexicographicSortSchema(builder.toSchema());
}

export const schema = buildSchema();
