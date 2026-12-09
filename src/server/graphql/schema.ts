import { GraphQLScalarType, Kind, lexicographicSortSchema } from "graphql";
import { db } from "../db/client";
import { createBuilder } from "./builder";

/**
 * The whole API. Reads go through Prisma (relations batched by the Pothos Prisma plugin); every
 * write is a mutation that checks its own rules on the server. Nothing here returns another
 * user's email.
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
      profile: t.relation("profile", { nullable: true }),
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
    }),
  });

  return lexicographicSortSchema(builder.toSchema());
}

export const schema = buildSchema();
