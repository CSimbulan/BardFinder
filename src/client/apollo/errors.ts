import { CombinedGraphQLErrors } from "@apollo/client/errors";

/**
 * What to tell the person when a mutation fails: the server's own message for something they can
 * fix (it's written for them), otherwise a general one.
 */
export function errorMessage(err: unknown): string {
  if (CombinedGraphQLErrors.is(err)) {
    const first = err.errors[0];
    if (first?.extensions?.code === "BAD_USER_INPUT") return first.message;
  }
  return "Something went wrong. Try again.";
}
