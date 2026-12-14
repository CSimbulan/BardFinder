import { graphql, type ExecutionResult } from "graphql";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccountError,
  changePassword,
  checkPassword,
  currentSessionState,
  recordSignIn,
  requestPasswordEmail,
  resendVerification,
  resetPassword,
  SIGN_IN_LIMIT,
  signUp,
  TooManySignInAttempts,
  verifyEmail,
} from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { outbox } from "../src/server/email";
import { STAGING_SIGN_UP_MESSAGE } from "../src/server/env";
import { hitLimit } from "../src/server/rate-limit";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

const BASE = "http://localhost:3000";
const SIGN_UP = { email: "Ann@Example.com", username: "Ann_Rocks", password: "correct horse" };

const userByEmail = (email: string) => db().user.findUniqueOrThrow({ where: { email } });

/** The token in the last emailed link to `path`. */
function lastLinkToken(path: string): string {
  const email = outbox.at(-1);
  const match = email && new RegExp(`${path}\\?token=([\\w-]+)`).exec(email.text);
  if (!match) throw new Error(`No ${path} link in the last email`);
  return decodeURIComponent(match[1]!);
}

/** Pretend the last emails went out over a minute ago, so another can be sent. */
const ageTokens = () =>
  db().emailToken.updateMany({ data: { createdAt: new Date(Date.now() - 120_000) } });

describe("signing up with email and password", () => {
  it("creates an unconfirmed account with a player profile, and emails a confirmation link", async () => {
    const result = await signUp(SIGN_UP, BASE);
    expect(result.email).toBe("sent");
    const user = await userByEmail("ann@example.com");
    expect(user.emailVerifiedAt).toBeNull();
    expect(user.role).toBe("USER");
    expect(user).toMatchObject({ username: "Ann_Rocks", usernameKey: "ann_rocks" });
    const profile = await db().profile.findUniqueOrThrow({ where: { userId: user.id } });
    expect(profile).toMatchObject({ playerName: "Music Explorer", points: 0, coins: 0, level: 1 });
    expect(profile.friendCode).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.to).toBe("ann@example.com");
    expect(outbox[0]!.text).toContain(`${BASE}/verify-email?token=`);
    expect((await currentSessionState(user.id))?.verified).toBe(false);
  });

  it("confirms the email once per link", async () => {
    await signUp(SIGN_UP, BASE);
    const token = lastLinkToken("/verify-email");
    expect(await verifyEmail(token)).not.toBeNull();
    expect((await userByEmail("ann@example.com")).emailVerifiedAt).toBeInstanceOf(Date);
    expect(await verifyEmail(token)).toBeNull();
    expect(await verifyEmail("not-a-token")).toBeNull();
  });

  it("rejects bad input and taken emails", async () => {
    await expect(signUp({ ...SIGN_UP, password: "short" }, BASE)).rejects.toThrow(AccountError);
    await expect(signUp({ ...SIGN_UP, email: "nope" }, BASE)).rejects.toThrow(AccountError);
    await signUp(SIGN_UP, BASE);
    await expect(signUp(SIGN_UP, BASE)).rejects.toThrow("already uses this email");
    expect(await db().user.count()).toBe(1);
    expect(await db().profile.count()).toBe(1);
  });

  it("needs a username of 3-20 letters, numbers or underscores", async () => {
    for (const username of ["ab", "a".repeat(21), "dj maple", "dj-maple", "dj.maple", "", 42]) {
      await expect(signUp({ ...SIGN_UP, username }, BASE)).rejects.toThrow(
        "Usernames are 3–20 letters, numbers or underscores",
      );
    }
    await signUp({ ...SIGN_UP, username: "  dj_Maple_22 " }, BASE);
    expect((await userByEmail("ann@example.com")).username).toBe("dj_Maple_22");
  });

  it("refuses a username that's taken, whatever its case", async () => {
    await signUp(SIGN_UP, BASE);
    const bob = { email: "bob@example.com", password: "correct horse" };
    await expect(signUp({ ...bob, username: "ANN_ROCKS" }, BASE)).rejects.toThrow(
      "That username is taken",
    );
    // The email is the one to fix first when both are taken.
    await expect(signUp({ ...SIGN_UP, username: "ann_rocks" }, BASE)).rejects.toThrow(
      "already uses this email",
    );
    await signUp({ ...bob, username: "Bob_Plays" }, BASE);
    expect(await db().user.count()).toBe(2);
  });

  it("keeps the username apart from the player name, which needn't be unique", async () => {
    await signUp(SIGN_UP, BASE);
    await signUp(
      { email: "bob@example.com", username: "Bob_Plays", password: "x".repeat(8) },
      BASE,
    );
    const names = await db().profile.findMany({ select: { playerName: true } });
    expect(names).toEqual([{ playerName: "Music Explorer" }, { playerName: "Music Explorer" }]);
  });

  it("limits resends to one a minute", async () => {
    await signUp(SIGN_UP, BASE);
    const { id } = await userByEmail("ann@example.com");
    expect(await resendVerification(id, BASE)).toBe("throttled");
    await ageTokens();
    expect(await resendVerification(id, BASE)).toBe("sent");
    expect(outbox).toHaveLength(2);
    // Only the newest link works.
    await verifyEmail(lastLinkToken("/verify-email"));
    expect(await resendVerification(id, BASE)).toBeNull();
  });

  it("is refused on the test site (staging), where accounts are made by hand", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    try {
      await expect(signUp(SIGN_UP, BASE)).rejects.toThrow(
        new AccountError(STAGING_SIGN_UP_MESSAGE),
      );
    } finally {
      vi.unstubAllEnvs();
    }
    expect(await db().user.count()).toBe(0);
    expect(outbox).toHaveLength(0);
    // The live site (Vercel Production) still takes sign-ups.
    vi.stubEnv("VERCEL_ENV", "production");
    try {
      expect((await signUp(SIGN_UP, BASE)).userId).toBeTruthy();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("when the email service refuses", () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => {
    process.env.BREVO_API_KEY = "test-key";
    process.env.EMAIL_FROM = "BardFinder <hello@example.com>";
    globalThis.fetch = (async () =>
      new Response('{"code":"unauthorized"}', { status: 401 })) as typeof fetch;
  });
  afterEach(() => {
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM;
    globalThis.fetch = realFetch;
  });

  it("still creates the account, and Resend can try again straight away", async () => {
    const quiet = console.error;
    console.error = () => {};
    try {
      const result = await signUp(SIGN_UP, BASE);
      expect(result.email).toBe("failed");
      const { id } = await userByEmail("ann@example.com");
      // No token left behind, so Resend isn't held back by the one-a-minute limit.
      expect(await db().emailToken.count()).toBe(0);
      expect(await resendVerification(id, BASE)).toBe("failed");
    } finally {
      console.error = quiet;
    }
  });
});

describe("signing in with a password", () => {
  it("accepts the right password only", async () => {
    await signUp(SIGN_UP, BASE);
    expect((await checkPassword("ANN@example.com", "correct horse"))?.email).toBe(
      "ann@example.com",
    );
    expect(await checkPassword("ann@example.com", "wrong horse")).toBeNull();
    expect(await checkPassword("bob@example.com", "correct horse")).toBeNull();
  });

  it("accepts the username instead of the email, in any case", async () => {
    await signUp(SIGN_UP, BASE);
    for (const login of ["Ann_Rocks", "ann_rocks", "ANN_ROCKS", " ann_rocks "]) {
      expect((await checkPassword(login, "correct horse"))?.email).toBe("ann@example.com");
    }
    expect(await checkPassword("ann_rocks", "wrong horse")).toBeNull();
    expect(await checkPassword("bob_plays", "correct horse")).toBeNull();
    // Neither a valid email nor a valid username.
    expect(await checkPassword("ann rocks", "correct horse")).toBeNull();
    expect(await checkPassword(undefined, "correct horse")).toBeNull();
  });

  it("isn't possible for a dev-login account, which has no password", async () => {
    await recordSignIn("dev@example.com", "dev");
    expect(await checkPassword("dev@example.com", "none")).toBeNull();
    expect(await checkPassword("dev@example.com", "anything at all")).toBeNull();
  });

  const guessWrong = async (email: string, times: number) => {
    for (let i = 0; i < times; i++) expect(await checkPassword(email, `guess ${i}`)).toBeNull();
  };

  it("pauses after too many wrong passwords, even for the right one", async () => {
    await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures);
    await expect(checkPassword("ANN@example.com", "correct horse")).rejects.toBeInstanceOf(
      TooManySignInAttempts,
    );
    // Another email isn't affected.
    expect(await checkPassword("bob@example.com", "anything")).toBeNull();
  });

  it("counts the email and the username against one limit", async () => {
    await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures / 2);
    await guessWrong("Ann_Rocks", SIGN_IN_LIMIT.failures / 2);
    for (const login of ["ann@example.com", "ann_rocks"]) {
      await expect(checkPassword(login, "correct horse")).rejects.toBeInstanceOf(
        TooManySignInAttempts,
      );
    }
  });

  it("counts emails and usernames with no account the same way", async () => {
    for (const login of ["nobody@example.com", "nobody_here"]) {
      await guessWrong(login, SIGN_IN_LIMIT.failures);
      await expect(checkPassword(login, "x")).rejects.toBeInstanceOf(TooManySignInAttempts);
    }
  });

  it("counts wrong passwords made at the same moment", async () => {
    const { userId } = await signUp(SIGN_UP, BASE);
    await Promise.all(
      Array.from({ length: SIGN_IN_LIMIT.failures }, (_, i) =>
        checkPassword(i % 2 ? "ann@example.com" : "ann_rocks", `guess ${i}`),
      ),
    );
    const row = await db().signInFailure.findUniqueOrThrow({ where: { key: `user:${userId}` } });
    expect(row.count).toBe(SIGN_IN_LIMIT.failures);
  });

  it("starts over when the window ends, and after a right password", async () => {
    const { userId } = await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures);
    await db().signInFailure.update({
      where: { key: `user:${userId}` },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures - 1);
    expect(await checkPassword("ann@example.com", "correct horse")).not.toBeNull();
    expect(await db().signInFailure.count()).toBe(0);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures - 1);
    expect(await checkPassword("ann@example.com", "correct horse")).not.toBeNull();
  });

  it("starts over after a password reset", async () => {
    await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures);
    await requestPasswordEmail("ann@example.com", BASE);
    expect(await resetPassword(lastLinkToken("/reset-password"), "brand new password")).toBe(
      "ann@example.com",
    );
    expect(await checkPassword("ann@example.com", "brand new password")).not.toBeNull();
  });
});

describe("password links", () => {
  it("say the same thing whether or not the account exists", async () => {
    await expect(requestPasswordEmail("nobody@example.com", BASE)).resolves.toBeUndefined();
    expect(outbox).toHaveLength(0);
    await expect(requestPasswordEmail("bad", BASE)).rejects.toThrow(AccountError);
  });

  it("reset a password once, confirm the email and sign out other sessions", async () => {
    await signUp(SIGN_UP, BASE);
    const before = await userByEmail("ann@example.com");
    await ageTokens();
    await requestPasswordEmail("ann@example.com", BASE);
    const token = lastLinkToken("/reset-password");
    await resetPassword(token, "brand new pass");
    const after = await userByEmail("ann@example.com");
    expect(after.emailVerifiedAt).toBeInstanceOf(Date);
    expect(after.sessionVersion).toBe(before.sessionVersion + 1);
    expect(await checkPassword("ann@example.com", "correct horse")).toBeNull();
    expect(await resetPassword(token, "another password")).toBeNull();
  });

  it("can only be used once, even by two clicks at the same moment", async () => {
    await signUp(SIGN_UP, BASE);
    await ageTokens();
    await requestPasswordEmail("ann@example.com", BASE);
    const token = lastLinkToken("/reset-password");
    const results = await Promise.all([
      resetPassword(token, "first new pass"),
      resetPassword(token, "second new pass"),
    ]);
    expect(results.filter((r) => r !== null)).toHaveLength(1);
  });

  it("expire", async () => {
    await signUp(SIGN_UP, BASE);
    await ageTokens();
    await requestPasswordEmail("ann@example.com", BASE);
    await db().emailToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await resetPassword(lastLinkToken("/reset-password"), "brand new pass")).toBeNull();
  });
});

describe("changing a password", () => {
  it("needs the current one, and signs out other sessions", async () => {
    await signUp(SIGN_UP, BASE);
    const { id, sessionVersion } = await userByEmail("ann@example.com");
    await expect(changePassword(id, "wrong one!", "next password")).rejects.toThrow(
      "current password is wrong",
    );
    await expect(changePassword(id, "correct horse", "short")).rejects.toThrow(AccountError);
    await changePassword(id, "correct horse", "next password");
    expect(await checkPassword("ann@example.com", "next password")).not.toBeNull();
    expect((await userByEmail("ann@example.com")).sessionVersion).toBe(sessionVersion + 1);
  });
});

describe("dev sign-in", () => {
  it("creates a confirmed account with a profile once, then reuses it", async () => {
    const first = await recordSignIn("Dev@Example.com", "dev");
    const second = await recordSignIn("dev@example.com", "dev");
    expect(first).toEqual(second);
    expect(first.verified).toBe(true);
    expect(await db().profile.count()).toBe(1);
  });

  it("gives each account a free username made from its email", async () => {
    await recordSignIn("dev@example.com", "dev");
    await recordSignIn("dev@other.test", "dev");
    await recordSignIn("a@example.com", "dev");
    await recordSignIn("first.last+tag@example.com", "dev");
    const names = (await db().user.findMany({ orderBy: { createdAt: "asc" } })).map(
      (u) => u.username,
    );
    expect(names[0]).toBe("dev");
    expect(names[1]).toMatch(/^dev_[0-9]{4}$/);
    expect(names.slice(2)).toEqual(["a__", "first_last_tag"]);
  });

  it("signs in new accounts at the same moment that would get the same username", async () => {
    // The emails all start with the same 15 characters, the most a username keeps. (Here the
    // sign-ins take turns; the clash this guards against showed up between parallel e2e workers.)
    const emails = Array.from({ length: 20 }, (_, i) => `e2e-17653000000${10 + i}@example.test`);
    await Promise.all(emails.map((email) => recordSignIn(email, "dev")));
    const users = await db().user.findMany({ select: { email: true, username: true } });
    expect(users.map((u) => u.email).sort()).toEqual(emails);
    expect(new Set(users.map((u) => u.username)).size).toBe(20);
  });

  it("signs in the same new account twice at the same moment", async () => {
    const [a, b] = await Promise.all([
      recordSignIn("dev@example.com", "dev"),
      recordSignIn("dev@example.com", "dev"),
    ]);
    expect(a).toEqual(b);
    expect(await db().user.count()).toBe(1);
  });

  it("is refused in production", async () => {
    const env = process.env as Record<string, string | undefined>;
    const before = env.NODE_ENV;
    env.NODE_ENV = "production";
    try {
      await expect(recordSignIn("dev@example.com", "dev")).rejects.toThrow("off in production");
    } finally {
      env.NODE_ENV = before;
    }
  });
});

describe("rate limits", () => {
  it("allow `max` uses per window, counting parallel ones", async () => {
    const results = await Promise.all(
      Array.from({ length: 7 }, () => hitLimit("signUp:1.2.3.4", 5, 60_000)),
    );
    expect(results.filter(Boolean)).toHaveLength(2);
    expect(await hitLimit("signUp:5.6.7.8", 5, 60_000)).toBe(false);
  });
});

describe("the me query", () => {
  async function me(userId: string | null) {
    const result = (await graphql({
      schema,
      source: `{ me { id email username emailVerified isAdmin profile { playerName friendCode points coins level characterCreated } } }`,
      contextValue: createContext(userId),
    })) as ExecutionResult<{ me: Record<string, unknown> | null }>;
    if (result.errors?.length) throw result.errors[0];
    return result.data!.me;
  }

  it("is null when signed out, and the user's own account when signed in", async () => {
    expect(await me(null)).toBeNull();
    const { userId } = await signUp(SIGN_UP, BASE);
    expect(await me(userId)).toMatchObject({
      id: userId,
      email: "ann@example.com",
      username: "Ann_Rocks",
      emailVerified: false,
      isAdmin: false,
      profile: { playerName: "Music Explorer", points: 0, coins: 0, level: 1 },
    });
  });

  it("can't reach another user's email or username: profiles have neither", async () => {
    const result = await graphql({
      schema,
      source: `{ __type(name: "Profile") { fields { name } } }`,
    });
    const fields = (result.data as { __type: { fields: { name: string }[] } }).__type.fields;
    const names = fields.map((f) => f.name.toLowerCase());
    expect(names).toContain("playername");
    expect(names.filter((n) => n.includes("email") || n.includes("username"))).toEqual([]);
  });
});
