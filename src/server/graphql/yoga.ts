import { createYoga, type Plugin } from "graphql-yoga";
import { createContext } from "./context";
import { schema } from "./schema";

/**
 * Refuses requests another website could make with the player's cookies (CSRF): anything a
 * browser marks as coming from another site, a different Origin, and POSTs that aren't JSON
 * (forms and text/plain posts need no permission check from the browser; JSON does). The app's
 * own client always sends same-origin JSON, so players never notice.
 */
export function csrfGuard(): Plugin {
  return {
    onRequest({ request, endResponse, fetchAPI }) {
      const refuse = () =>
        endResponse(
          new fetchAPI.Response(JSON.stringify({ errors: [{ message: "Request refused" }] }), {
            status: 403,
            headers: { "content-type": "application/json" },
          }),
        );
      if (request.method === "OPTIONS") return;
      const site = request.headers.get("sec-fetch-site");
      if (site === "cross-site" || site === "same-site") return refuse();
      const origin = request.headers.get("origin");
      if (origin) {
        const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
        let originHost: string | null = null;
        try {
          originHost = new URL(origin).host;
        } catch {
          // A malformed Origin is refused below.
        }
        if (!host || originHost !== host) return refuse();
      }
      if (request.method === "POST") {
        const type = request.headers.get("content-type") ?? "";
        if (!/^application\/(graphql-response\+)?json\b/i.test(type)) return refuse();
      }
    },
  };
}

/**
 * Framework-agnostic Yoga server. `getUserId` resolves the caller from the request,
 * so the same server can move to a standalone Node process later.
 */
export function createGraphQLServer(options: {
  endpoint: string;
  getUserId: (request: Request) => Promise<string | null>;
}) {
  return createYoga({
    schema,
    graphqlEndpoint: options.endpoint,
    graphiql: process.env.NODE_ENV !== "production",
    fetchAPI: { Response },
    plugins: [csrfGuard()],
    context: async ({ request }) => createContext(await options.getUserId(request)),
  });
}
