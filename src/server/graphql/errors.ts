import { GraphQLError } from "graphql";
import { z } from "zod";

export const unauthenticated = () =>
  new GraphQLError("Sign in required", { extensions: { code: "UNAUTHENTICATED" } });

export const forbidden = (message = "Not allowed") =>
  new GraphQLError(message, { extensions: { code: "FORBIDDEN" } });

export const notFound = (what: string) =>
  new GraphQLError(`${what} not found`, { extensions: { code: "NOT_FOUND" } });

export const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });

/**
 * Validate with zod, turning a failure into a BAD_USER_INPUT GraphQL error whose message is the
 * first problem found, in words the page can show as they are.
 */
export function parse<Out, In = unknown>(schema: z.ZodType<Out, In>, value: unknown): Out {
  const result = schema.safeParse(value);
  if (!result.success) throw badInput(result.error.issues[0]?.message ?? "Invalid input");
  return result.data;
}

/** The signed-in user's id, or an UNAUTHENTICATED error. */
export function requireUserId(ctx: { userId: string | null }): string {
  if (!ctx.userId) throw unauthenticated();
  return ctx.userId;
}
