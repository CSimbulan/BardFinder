import { randomInt } from "node:crypto";
import { z } from "zod";
import { Prisma, type EmailTokenKind, type User } from "../../generated/prisma/client";
import { db, type Tx } from "../db/client";
import {
  passwordEmailMessage,
  sendEmail,
  venuesLeftEmailMessage,
  verifyEmailMessage,
} from "../email";
import { configuredSiteUrl, isStaging, STAGING_SIGN_UP_MESSAGE, supportEmails } from "../env";
import { notifyAdmins } from "../notify";
import { bandLeaving } from "../follows";
import {
  deleteVenue,
  keepVenue,
  leaveToAdmins,
  VENUE_CHOICES,
  type VenueChoice,
} from "../venues/removal";
import { countHit } from "../rate-limit";
import { hashPassword, hashToken, newToken, passwordSchema, verifyPassword } from "./passwords";
import { isSuspended, suspensionMessage } from "../admin/players";

// Email-and-password accounts: sign-up, confirming the email, resetting and changing passwords,
// and what a session needs to know at each sign-in. Framework-free (no next/* or Auth.js), so
// tests call these directly. Ported from Maple Flow, without its Google/GitHub sign-in.

/** A problem to show the person (wrong password, email taken...). */
export class AccountError extends Error {}

const LIFETIME: Record<EmailTokenKind, number> = {
  VERIFY_EMAIL: 24 * 60 * 60 * 1000,
  RESET_PASSWORD: 60 * 60 * 1000,
};
/** At most one email of each kind per user per minute. */
const RESEND_AFTER_MS = 60 * 1000;

export const emailSchema = z
  .email("Enter a valid email address")
  .max(254)
  .transform((e) => e.toLowerCase());

/** Sign-in usernames: 3-20 letters, digits or _ (a database CHECK says the same). */
const USERNAME_RULES = "Usernames are 3–20 letters, numbers or underscores";
export const usernameSchema = z
  .string({ error: USERNAME_RULES })
  .trim()
  .regex(/^[A-Za-z0-9_]{3,20}$/, USERNAME_RULES);

/** The lower-cased form that keeps usernames unique ignoring case ("Chris" and "chris"). */
const usernameKey = (username: string) => username.toLowerCase();

/** Stored in place of a hash for dev-login users: no password matches it. */
const NO_PASSWORD = "none";

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AccountError(result.error.issues[0]?.message ?? "Invalid input");
  return result.data;
}

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

// ---- Friend codes ----

/** Letters and digits that can't be mistaken for each other (no 0/O, 1/I/L). */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function newFriendCode(): string {
  return Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
}

/** Create the player profile for a new user, retrying on the rare friend-code clash. */
async function createProfile(tx: Tx, userId: string) {
  for (let attempt = 0; ; attempt++) {
    const friendCode = newFriendCode();
    const taken = await tx.profile.findUnique({ where: { friendCode }, select: { userId: true } });
    if (!taken) {
      await tx.profile.create({ data: { userId, friendCode } });
      return;
    }
    if (attempt > 10) throw new Error("Couldn't find a free friend code");
  }
}

// ---- Emailed links ----

/**
 * A fresh link token of `kind` for the user, replacing any earlier one. Null if one was issued
 * less than a minute ago (so the link can't be used to flood an inbox).
 */
async function issueToken(userId: string, kind: EmailTokenKind): Promise<string | null> {
  const recent = await db().emailToken.findFirst({
    where: { userId, kind, createdAt: { gt: new Date(Date.now() - RESEND_AFTER_MS) } },
    select: { id: true },
  });
  if (recent) return null;
  const { token, tokenHash } = newToken();
  const expiresAt = new Date(Date.now() + LIFETIME[kind]);
  await db().emailToken.upsert({
    where: { userId_kind: { userId, kind } },
    create: { userId, kind, tokenHash, expiresAt },
    update: { tokenHash, expiresAt, createdAt: new Date() },
  });
  return token;
}

/** The live token's user, consuming the token. Null if it's unknown or expired. */
async function consumeToken(token: string, kind: EmailTokenKind): Promise<string | null> {
  let row;
  try {
    // One statement, so two clicks on the same link can't both use it.
    row = await db().emailToken.delete({
      where: { tokenHash: hashToken(token), kind },
      select: { userId: true, expiresAt: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
    throw err;
  }
  if (row.expiresAt.getTime() < Date.now()) return null;
  return row.userId;
}

const link = (baseUrl: string, path: string, token: string) =>
  `${baseUrl.replace(/\/$/, "")}${path}?token=${encodeURIComponent(token)}`;

/** How an attempt to email a link went. */
export type EmailOutcome = "sent" | "throttled" | "failed";

/**
 * Email a fresh link of `kind`. A failed send (the email service is down or refuses) is logged
 * and reported, never thrown, so it can't break sign-up; its token is dropped so the person can
 * try again straight away.
 */
async function emailLink(
  user: Pick<User, "id" | "email">,
  kind: EmailTokenKind,
  baseUrl: string,
): Promise<EmailOutcome> {
  const token = await issueToken(user.id, kind);
  if (!token) return "throttled";
  const message =
    kind === "VERIFY_EMAIL"
      ? verifyEmailMessage(user.email, link(baseUrl, "/verify-email", token))
      : passwordEmailMessage(user.email, link(baseUrl, "/reset-password", token));
  try {
    await sendEmail(message);
    return "sent";
  } catch (err) {
    console.error(`[email] Couldn't send the ${kind} email:`, err);
    await db().emailToken.deleteMany({ where: { userId: user.id, kind } });
    return "failed";
  }
}

// ---- Sign-up and confirmation ----

export type SignUpResult = { userId: string; email: EmailOutcome };

/** Throws the message to show if an account already uses this email or username. */
async function assertAvailable(email: string, key: string) {
  const taken = await db().user.findMany({
    where: { OR: [{ email }, { usernameKey: key }] },
    select: { email: true },
  });
  if (taken.some((user) => user.email === email)) {
    throw new AccountError("An account already uses this email. Sign in instead.");
  }
  if (taken.length > 0) throw new AccountError("That username is taken. Try another.");
}

/**
 * Create an unconfirmed account with its player profile, and email the confirmation link. Refused
 * on the test site (staging), where accounts are made by hand with `npm run staging:account`.
 */
export async function signUp(
  input: { email: unknown; username: unknown; password: unknown },
  baseUrl: string,
): Promise<SignUpResult> {
  if (isStaging()) throw new AccountError(STAGING_SIGN_UP_MESSAGE);
  const user = await createAccount(input);
  return { userId: user.id, email: await emailLink(user, "VERIFY_EMAIL", baseUrl) };
}

/**
 * Create an account with its player profile (same rules as sign-up, no email sent).
 * `emailConfirmed`: for test accounts made by hand on staging (`npm run staging:account`).
 */
export async function createAccount(
  input: { email: unknown; username: unknown; password: unknown },
  { emailConfirmed = false }: { emailConfirmed?: boolean } = {},
): Promise<User> {
  const email = parse(emailSchema, input.email);
  const username = parse(usernameSchema, input.username);
  const password = parse(passwordSchema, input.password);
  const key = usernameKey(username);
  // A new account with the email of one deleted in the last 30 days: the old one goes for good now.
  const leaving = await db().user.findFirst({
    where: { email, deleteAfter: { not: null } },
    select: { id: true },
  });
  if (leaving) await eraseAccount(leaving.id);
  await assertAvailable(email, key);
  const passwordHash = await hashPassword(password);
  let user: User;
  try {
    user = await db().$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          username,
          usernameKey: key,
          passwordHash,
          ...(emailConfirmed && { emailVerifiedAt: new Date() }),
        },
      });
      await createProfile(tx, created.id);
      return created;
    });
  } catch (err) {
    // Taken by another sign-up since the check: say which.
    if (isUniqueViolation(err)) await assertAvailable(email, key);
    throw err;
  }
  return user;
}

/** Email the confirmation link again (at most once a minute). Null if there's nothing to confirm. */
export async function resendVerification(
  userId: string,
  baseUrl: string,
): Promise<EmailOutcome | null> {
  const user = await db().user.findUnique({ where: { id: userId } });
  if (!user || user.emailVerifiedAt) return null;
  return emailLink(user, "VERIFY_EMAIL", baseUrl);
}

/** Confirm the email the link was sent to. The user's id, or null for a bad or expired link. */
export async function verifyEmail(token: string): Promise<string | null> {
  const userId = await consumeToken(token, "VERIFY_EMAIL");
  if (!userId) return null;
  await db().user.updateMany({
    where: { id: userId, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
  return userId;
}

// ---- Passwords ----

/**
 * Email a reset link if an account uses `email`. Says nothing either way, so the form can't be
 * used to find out who has an account.
 */
export async function requestPasswordEmail(email: unknown, baseUrl: string): Promise<void> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) throw new AccountError("Enter a valid email address");
  const user = await db().user.findUnique({ where: { email: parsed.data } });
  // A failed send is logged but not reported: the answer must not depend on whether the account
  // exists.
  if (user) await emailLink(user, "RESET_PASSWORD", baseUrl);
}

/**
 * Set the password from an emailed link. The link proves the email, so it's confirmed too, and
 * every existing session is signed out. Returns the email to sign in with, or null for a bad or
 * expired link.
 */
export async function resetPassword(token: string, password: unknown): Promise<string | null> {
  const next = parse(passwordSchema, password);
  const userId = await consumeToken(token, "RESET_PASSWORD");
  if (!userId) return null;
  const current = await db().user.findUnique({ where: { id: userId } });
  if (!current) return null;
  const user = await db().user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(next),
      sessionVersion: { increment: 1 },
      emailVerifiedAt: current.emailVerifiedAt ?? new Date(),
    },
  });
  // A reset is the way out of too many wrong passwords (TooManySignInAttempts says so).
  await db().signInFailure.deleteMany({ where: { key: failureKey(user) } });
  return user.email;
}

/** Change the password from Settings. Signs out the person's other sessions. */
export async function changePassword(userId: string, current: unknown, next: unknown) {
  const password = parse(passwordSchema, next);
  const user = await db().user.findUnique({ where: { id: userId } });
  if (!user) throw new AccountError("Account not found");
  if (typeof current !== "string" || !(await verifyPassword(current, user.passwordHash))) {
    throw new AccountError("Your current password is wrong");
  }
  await db().user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(password), sessionVersion: { increment: 1 } },
  });
}

/**
 * Delete the account and everything that belongs to it (profile, items, points, check-ins,
 * RSVPs: the database cascades). Needs their password. Events they created stay, without their
 * name. Accounts made by the development-only sign-in have no password, so outside production
 * they're deleted without one. For each venue they ran, `choices` says what happens to it (see
 * src/server/venues/removal.ts); a venue with no choice is left to the admins. If they ran any,
 * the admins get an Inbox notice, and venues left to them wait off the map for an admin to keep,
 * give away or delete; the person is emailed (if their address was confirmed) that those go
 * within a week unless they reply.
 */
export async function deleteAccount(
  userId: string,
  password: unknown,
  choices: Record<string, VenueChoice> = {},
) {
  await confirmDeletion(userId, password);
  await eraseAccount(userId, choices);
}

/** Days between deleting your own account and it really going; signing in cancels it. */
export const ACCOUNT_UNDO_DAYS = 30;

/** The account, if this password lets it be deleted (see deleteAccount). */
async function confirmDeletion(userId: string, password: unknown) {
  const user = await db().user.findUnique({ where: { id: userId } });
  if (!user) throw new AccountError("Account not found");
  const devAccount = user.passwordHash === NO_PASSWORD && process.env.NODE_ENV !== "production";
  if (
    !devAccount &&
    (typeof password !== "string" ||
      password.length > 128 ||
      !(await verifyPassword(password, user.passwordHash)))
  ) {
    throw new AccountError("That password is wrong");
  }
  return user;
}

/**
 * What Settings' Delete Account does. To them and everyone else the account is gone at once:
 * venues handed over (as deleteAccount does), band page taken down, signed out everywhere, no
 * signing in, and hidden from friends. The rest is kept for ACCOUNT_UNDO_DAYS in case they email
 * us to restore it (an admin's Restore account), then the daily clean-up deletes it. Returns when.
 */
export async function scheduleAccountDeletion(
  userId: string,
  password: unknown,
  choices: Record<string, VenueChoice> = {},
) {
  const user = await confirmDeletion(userId, password);
  // Venues don't wait: they're handed over now, as they always were.
  await handOverVenues(user, choices);
  const when = new Date(Date.now() + ACCOUNT_UNDO_DAYS * 24 * 60 * 60 * 1000);
  await db().$transaction(async (tx) => {
    const band = await tx.artistProfile.findUnique({
      where: { userId },
      select: { id: true, hidden: true },
    });
    const hideBand = !!band && !band.hidden;
    if (band && hideBand) {
      await bandLeaving(tx, band.id, "deleted");
      await tx.artistProfile.update({ where: { id: band.id }, data: { hidden: true } });
    }
    await tx.sharedLocation.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: { deleteAfter: when, sessionVersion: { increment: 1 } },
    });
    // In the admin log, so Restore account knows what to put back.
    await tx.adminAction.create({
      data: {
        adminId: null,
        kind: "player",
        targetId: userId,
        action: "ACCOUNT_DELETE",
        reason: "Deleted their account in Settings",
        changes: { bandHidden: [false, hideBand] },
      },
    });
  });
  return when;
}

/**
 * Really delete the account (no password: already checked when it was asked for). Used by
 * deleteAccount and, for accounts whose ACCOUNT_UNDO_DAYS are up, by the daily clean-up.
 */
export async function eraseAccount(userId: string, choices: Record<string, VenueChoice> = {}) {
  const user = await db().user.findUnique({ where: { id: userId } });
  if (!user) throw new AccountError("Account not found");
  await handOverVenues(user, choices);
  await db().$transaction(async (tx) => {
    const band = await tx.artistProfile.findUnique({ where: { userId }, select: { id: true } });
    if (band) await bandLeaving(tx, band.id, "deleted");
    await tx.signInFailure.deleteMany({ where: { key: failureKey(user) } });
    await tx.user.delete({ where: { id: userId } });
  });
}

/**
 * Hand over the venues a leaving player runs, as `choices` says (see src/server/venues/removal.ts;
 * no choice means left to the admins), telling the admins and emailing the player about venues
 * left to admins. Nothing to do if they run none.
 */
async function handOverVenues(user: User, choices: Record<string, VenueChoice>) {
  const userId = user.id;
  const venues = await db().venue.findMany({
    where: { ownerId: userId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const choiceOf = (id: string): VenueChoice =>
    VENUE_CHOICES.includes(choices[id]!) ? choices[id]! : "ADMIN";
  const left = venues.filter((v) => choiceOf(v.id) === "ADMIN");
  const kept = venues.filter((v) => choiceOf(v.id) === "KEEP");
  const deleted = venues.filter((v) => choiceOf(v.id) === "DELETE");
  if (!venues.length) return;
  const names = (list: { name: string }[]) => list.map((v) => v.name).join(", ");
  await db().$transaction(async (tx) => {
    if (venues.length) {
      const parts = [
        left.length &&
          `They left ${names(left)} to the admins: ${left.length === 1 ? "it's" : "they're"} off ` +
            `the map until you keep, give away or delete ${left.length === 1 ? "it" : "them"} ` +
            `in the Removals tab in Admin (aim for within a week). ` +
            (user.emailVerifiedAt
              ? `They've been emailed at ${user.email}.`
              : `Their email ${user.email} wasn't confirmed, so it wasn't emailed.`),
        kept.length && `They kept ${names(kept)} on the map with no manager.`,
        deleted.length && `They removed ${names(deleted)}.`,
      ].filter(Boolean);
      await notifyAdmins(
        {
          kind: "ACCOUNT_DELETED",
          title: `@${user.username} deleted their account`,
          body: parts.join(" "),
          link: left.length ? "/admin?tab=removals" : "/admin",
        },
        { tx },
      );
    }
    await leaveToAdmins(
      tx,
      left.map((v) => v.id),
      user,
    );
    for (const v of kept) await keepVenue(tx, v.id);
    for (const v of deleted) await deleteVenue(tx, v.id);
  });
  if (left.length && user.emailVerifiedAt) {
    // In the background: the venues are already handed over, so a failed email mustn't undo that.
    void sendEmail(
      venuesLeftEmailMessage(
        user.email,
        left.map((v) => v.name),
        configuredSiteUrl() ?? "http://localhost:3000",
        supportEmails()[0],
      ),
    ).catch((err) => console.error(`[accounts] couldn't email about venues: ${String(err)}`));
  }
}

// ---- Signing in ----

/** Wrong passwords allowed for one account in a window, before sign-in pauses until it ends. */
export const SIGN_IN_LIMIT = { failures: 10, windowMs: 15 * 60 * 1000 };

/** Too many wrong passwords lately: no password is checked until the window ends. */
export class TooManySignInAttempts extends AccountError {
  constructor() {
    super(
      "Too many wrong passwords for this account. Wait 15 minutes and try again, or reset your password.",
    );
  }
}

/** Where an account's wrong passwords are counted, whether its email or username was typed. */
const failureKey = (user: Pick<User, "id">) => `user:${user.id}`;

/**
 * What someone typed to sign in: an email if it has an @, otherwise a username. Null if it can't
 * be either.
 */
function parseLogin(value: unknown): { email: string } | { usernameKey: string } | null {
  if (typeof value !== "string") return null;
  const login = value.trim();
  if (login.includes("@")) {
    const email = emailSchema.safeParse(login);
    return email.success ? { email: email.data } : null;
  }
  const username = usernameSchema.safeParse(login);
  return username.success ? { usernameKey: usernameKey(username.data) } : null;
}

// A real hash to compare against when no account matches, so a wrong email or username takes as
// long as a wrong password.
let dummyHash: Promise<string> | null = null;

/**
 * The user whose email or username (`login`) and password these are, or null. After
 * SIGN_IN_LIMIT wrong passwords for an account (whichever of the two was typed; also counted for
 * logins with no account, so this doesn't reveal which exist), throws TooManySignInAttempts
 * until the window ends, so passwords can't be guessed at speed. A right password clears the
 * count.
 */
export async function checkPassword(login: unknown, password: unknown): Promise<User | null> {
  const where = parseLogin(login);
  if (!where || typeof password !== "string" || password.length > 128) return null;
  const user = await db().user.findUnique({ where });
  const key = user
    ? failureKey(user)
    : `login:${"email" in where ? where.email : where.usernameKey}`;
  const failures = await db().signInFailure.findFirst({
    where: { key, expiresAt: { gt: new Date() } },
  });
  if (failures && failures.count >= SIGN_IN_LIMIT.failures) throw new TooManySignInAttempts();

  const ok = user
    ? await verifyPassword(password, user.passwordHash)
    : // No account: take as long as a real check anyway.
      (await verifyPassword(password, await (dummyHash ??= hashPassword("not a real password"))),
      false);
  if (ok) {
    await db().signInFailure.deleteMany({ where: { key } });
    return user;
  }
  await countHit("SignInFailure", key, SIGN_IN_LIMIT.windowMs);
  return null;
}

/**
 * Why the account behind this login can't sign in, if it's suspended or deleted. Only asked after
 * a right password (the sign-in said "suspended"), so it never tells strangers anything.
 */
export async function suspensionFor(login: unknown): Promise<string | null> {
  const where = parseLogin(login);
  if (!where) return null;
  const user = await db().user.findUnique({
    where,
    select: { suspendedUntil: true, suspendReason: true, deleteAfter: true },
  });
  if (!user) return null;
  return user.deleteAfter ? deletedMessage(user.deleteAfter) : suspensionMessage(user);
}

/** What the sign-in page says for a deleted account still inside its ACCOUNT_UNDO_DAYS. */
export function deletedMessage(deleteAfter: Date) {
  const day = deleteAfter.toLocaleDateString("en-CA", {
    timeZone: "America/Toronto",
    dateStyle: "long",
  });
  const support = supportEmails()[0];
  return `This account was deleted. Changed your mind? Email us${support ? ` at ${support}` : ""} before ${day} and we'll restore it.`;
}

/** What a session token carries about the user, to notice sign-outs and confirmations. */
export type SessionState = { uid: string; sv: number; verified: boolean };

const stateOf = (user: Pick<User, "id" | "sessionVersion" | "emailVerifiedAt">): SessionState => ({
  uid: user.id,
  sv: user.sessionVersion,
  verified: user.emailVerifiedAt !== null,
});

/**
 * The session state for a password sign-in, or for the development-only email sign-in, which
 * creates a confirmed account (with no usable password) the first time an email is used, and
 * makes it an admin or a regular user as the dev sign-in form asked.
 */
export async function recordSignIn(
  email: string,
  method: "password" | "dev",
  { admin = false }: { admin?: boolean } = {},
): Promise<SessionState> {
  const address = email.toLowerCase();
  if (method === "password") {
    const user = await db().user.findUniqueOrThrow({ where: { email: address } });
    return stateOf(user);
  }
  if (process.env.NODE_ENV === "production") throw new Error("Dev sign-in is off in production");
  const user = await findOrCreateDevUser(address);
  if (isSuspended(user)) throw new AccountError(suspensionMessage(user) ?? "Suspended");
  if (user.deleteAfter) throw new AccountError(deletedMessage(user.deleteAfter));
  const role = admin ? "ADMIN" : "USER";
  if (user.role !== role) await db().user.update({ where: { id: user.id }, data: { role } });
  return stateOf(user);
}

async function findOrCreateDevUser(address: string): Promise<User> {
  for (let attempt = 1; ; attempt++) {
    const existing = await db().user.findUnique({ where: { email: address } });
    if (existing) return existing;
    try {
      return await db().$transaction(async (tx) => {
        const username = await freeDevUsername(tx, address);
        const created = await tx.user.create({
          data: {
            email: address,
            username,
            usernameKey: usernameKey(username),
            passwordHash: NO_PASSWORD,
            emailVerifiedAt: new Date(),
          },
        });
        await createProfile(tx, created.id);
        return created;
      });
    } catch (err) {
      // Either a sign-in a moment ago created this account (found on the next pass), or another
      // new account took the same username at the same moment (the next pass picks another).
      if (!isUniqueViolation(err) || attempt === 3) throw err;
    }
  }
}

/** A free username for a dev sign-in account, made from the first part of its email. */
async function freeDevUsername(tx: Tx, email: string): Promise<string> {
  const base = email
    .split("@")[0]!
    .replace(/[^A-Za-z0-9_]/g, "_")
    .slice(0, 15)
    .padEnd(3, "_");
  for (let attempt = 0; attempt < 20; attempt++) {
    const username = attempt === 0 ? base : `${base}_${randomInt(1000, 10000)}`;
    const taken = await tx.user.findUnique({
      where: { usernameKey: usernameKey(username) },
      select: { id: true },
    });
    if (!taken) return username;
  }
  throw new Error("Couldn't find a free username");
}

/** The session state now, or null if the user is gone. */
export async function currentSessionState(userId: string): Promise<SessionState | null> {
  const user = await db().user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      sessionVersion: true,
      emailVerifiedAt: true,
      suspendedUntil: true,
      deleteAfter: true,
    },
  });
  // A suspended account is signed out at its next check.
  return user && !isSuspended(user) && !user.deleteAfter ? stateOf(user) : null;
}
