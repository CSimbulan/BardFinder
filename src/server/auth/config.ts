import NextAuth, { AuthError, CredentialsSignin, type DefaultSession } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { isSuspended } from "../admin/players";
import {
  checkPassword,
  currentSessionState,
  recordSignIn,
  TooManySignInAttempts,
  type SessionState,
} from "./accounts";

// Auth.js with JWT sessions. BardFinder has its own email-and-password accounts only (no Google
// or other social sign-in). A development-only email sign-in can be switched on locally.

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      /** Whether their email is confirmed. */ verified: boolean;
    } & DefaultSession["user"];
  }
}

export const devLoginEnabled =
  process.env.NODE_ENV !== "production" && process.env.AUTH_DEV_LOGIN === "true";

/** Shown on the sign-in page for a wrong email or password. */
class WrongPassword extends CredentialsSignin {
  code = "wrong_password";
}

/** A right password for a suspended or deleted account (the sign-in page says why). */
export const SUSPENDED = "suspended";
class Suspended extends CredentialsSignin {
  code = SUSPENDED;
}

/** Too many wrong passwords for this email lately (see SIGN_IN_LIMIT). */
export const TOO_MANY_ATTEMPTS = "too_many_attempts";
class TooManyAttempts extends CredentialsSignin {
  code = TOO_MANY_ATTEMPTS;
}

const providers: Provider[] = [
  Credentials({
    id: "password",
    name: "Email or username, and password",
    credentials: { login: { type: "text" }, password: { type: "password" } },
    async authorize(credentials) {
      let user;
      try {
        user = await checkPassword(credentials?.login, credentials?.password);
      } catch (err) {
        if (err instanceof TooManySignInAttempts) throw new TooManyAttempts();
        throw err;
      }
      if (!user) throw new WrongPassword();
      // Suspended, or deleted and waiting out its 30 days: the sign-in page says which.
      if (isSuspended(user) || user.deleteAfter) throw new Suspended();
      return { id: user.id, email: user.email };
    },
  }),
];
if (devLoginEnabled) {
  providers.push(
    Credentials({
      id: "dev",
      name: "Dev login",
      credentials: { email: { label: "Email", type: "email" }, admin: { type: "checkbox" } },
      authorize(credentials) {
        const parsed = z.object({ email: z.email() }).safeParse(credentials);
        if (!parsed.success) return null;
        const email = parsed.data.email.toLowerCase();
        // Passed on to the jwt callback, which makes the account an admin or not.
        return { id: email, email, devAdmin: credentials?.admin === "true" };
      },
    }),
  );
}

/**
 * Auth.js's own error output, except for a session cookie this server can't read. That cookie was
 * made with another secret: every `npm run dev:local` makes a new one (with a fresh database), and
 * AUTH_SECRET may be rotated in production. Auth.js already treats the browser as signed out, so
 * instead of a stack trace on every page, print one line per server start.
 */
let reportedUnreadableCookie = false;
function logAuthError(error: Error) {
  const name = error instanceof AuthError ? error.type : error.name;
  if (name === "JWTSessionError") {
    if (!reportedUnreadableCookie) {
      console.warn(
        "[auth] Ignored a session cookie made with a different secret (for example by an earlier " +
          "dev:local run). That browser counts as signed out until it signs in again.",
      );
      reportedUnreadableCookie = true;
    }
    return;
  }
  console.error(`[auth][error] ${name}: ${error.message}`);
  const cause = error.cause;
  if (cause && typeof cause === "object" && "err" in cause && cause.err instanceof Error) {
    console.error("[auth][cause]:", cause.err.stack);
  } else if (error.stack) {
    console.error(error.stack);
  }
}

/** How often a confirmed session re-checks that it hasn't been signed out elsewhere. */
const RECHECK_MS = 5 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt" },
  logger: { error: logAuthError },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async jwt({ token, user, account }) {
      // `user` is only present on sign-in: look up (or, for dev sign-in, create) our user then.
      if (user?.email && account) {
        const state =
          account.provider === "dev"
            ? await recordSignIn(user.email, "dev", {
                admin: (user as { devAdmin?: boolean }).devAdmin === true,
              })
            : await recordSignIn(user.email, "password");
        return { ...token, ...state, checkedAt: Date.now() };
      }
      // Later requests: notice a password change or reset elsewhere (ends this session), and a
      // confirmed email (clears the banner). Unconfirmed sessions check every time.
      if (typeof token.uid !== "string") return token;
      const checkedAt = typeof token.checkedAt === "number" ? token.checkedAt : 0;
      if (token.verified === true && Date.now() - checkedAt < RECHECK_MS) return token;
      const state: SessionState | null = await currentSessionState(token.uid);
      if (!state || state.sv !== (token.sv ?? 0)) return null;
      return { ...token, verified: state.verified, checkedAt: Date.now() };
    },
    session({ session, token }) {
      if (typeof token.uid === "string") session.user.id = token.uid;
      session.user.verified = token.verified !== false;
      return session;
    },
  },
});
