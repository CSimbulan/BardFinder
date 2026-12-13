import { graphql, type ExecutionResult } from "graphql";
import { describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// The admin look-up through the real schema against a throwaway Postgres.

async function run(source: string, variableValues: Record<string, unknown>, userId: string | null) {
  return (await graphql({
    schema,
    source,
    variableValues,
    contextValue: createContext(userId),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as ExecutionResult<Record<string, any>>;
}

const SEARCH = `query ($text: String!) {
  adminSearch(text: $text) {
    venues { kind id title flags }
    shows { kind id title flags }
    players { kind id title subtitle }
    bands { kind id title }
  }
}`;
const RECORD = `query ($kind: String!, $id: ID!) {
  adminRecord(kind: $kind, id: $id) {
    title flags publicPath
    facts { label value link { kind id } }
    lists { title items { id title } }
  }
}`;

async function newUser(name: string, admin = false) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev")).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  if (admin) await db().user.update({ where: { id: uid }, data: { role: "ADMIN" } });
  return uid;
}

async function setUp() {
  const admin = await newUser("boss", true);
  const maya = await newUser("maya");
  const venue = await db().venue.create({
    data: {
      id: "user/lookup-hall",
      name: "Lookup Hall",
      latitude: 43.65,
      longitude: -79.4,
      venueType: "bar",
      source: "USER",
      hidden: true,
      ownerId: maya,
    },
  });
  await db().handle.create({ data: { name: "lookuphall", venueId: venue.id } });
  const show = await db().event.create({
    data: {
      source: "USER",
      title: "Lookup Night",
      artistName: "The Finders",
      venueId: venue.id,
      startsAt: new Date(Date.now() + 86_400_000),
      createdById: maya,
      showCode: "k7q3",
    },
  });
  const band = await db().artistProfile.create({
    data: { userId: maya, name: "The Finders", genre: "Indie" },
  });
  return { admin, maya, venue, show, band };
}

describe("admin look-up", () => {
  it("is for admins only", async () => {
    const { maya } = await setUp();
    const result = await run(SEARCH, { text: "lookup" }, maya);
    expect(result.errors?.[0]?.message).toBe("Admins only");
    expect((await run(RECORD, { kind: "venue", id: "x" }, null)).errors).toHaveLength(1);
  });

  it("finds hidden venues, shows by code, players and bands", async () => {
    const { admin, venue, show, band, maya } = await setUp();
    const found = (await run(SEARCH, { text: "lookup" }, admin)).data!.adminSearch;
    expect(found.venues).toEqual([
      { kind: "venue", id: venue.id, title: "Lookup Hall", flags: ["Hidden"] },
    ]);
    expect(found.shows.map((s: { id: string }) => s.id)).toEqual([show.id]);

    const byCode = (await run(SEARCH, { text: "K7Q3" }, admin)).data!.adminSearch;
    expect(byCode.shows[0].id).toBe(show.id);

    const byLink = (await run(SEARCH, { text: "bard.website/lookuphall" }, admin)).data!
      .adminSearch;
    expect(byLink.venues[0].id).toBe(venue.id);

    const bands = (await run(SEARCH, { text: "finders" }, admin)).data!.adminSearch;
    expect(bands.bands[0].id).toBe(band.id);

    const friendCode = (await db().profile.findUniqueOrThrow({ where: { userId: maya } }))
      .friendCode;
    const byFriend = (await run(SEARCH, { text: friendCode }, admin)).data!.adminSearch;
    expect(byFriend.players[0].id).toBe(maya);
  });

  it("matches an email only when it's typed whole", async () => {
    const { admin, maya } = await setUp();
    const whole = (await run(SEARCH, { text: "MAYA@example.com" }, admin)).data!.adminSearch;
    expect(whole.players.map((p: { id: string }) => p.id)).toEqual([maya]);
    const part = (await run(SEARCH, { text: "example.com" }, admin)).data!.adminSearch;
    expect(part.players).toEqual([]);
    const one = (await run(SEARCH, { text: "m" }, admin)).data!.adminSearch;
    expect(one).toEqual({ venues: [], shows: [], players: [], bands: [] });
  });

  it("shows a page of facts, with the email part-hidden", async () => {
    const { admin, maya, venue, show } = await setUp();
    const v = (await run(RECORD, { kind: "venue", id: venue.id }, admin)).data!.adminRecord;
    expect(v.title).toBe("Lookup Hall");
    expect(v.facts).toContainEqual({
      label: "Runs it",
      value: "maya",
      link: { kind: "player", id: maya },
    });
    expect(v.lists[0].items[0].id).toBe(show.id);

    const p = (await run(RECORD, { kind: "player", id: maya }, admin)).data!.adminRecord;
    expect(p.facts).toContainEqual({ label: "Email", value: "m•••@example.com", link: null });
    expect(JSON.stringify(p)).not.toContain("maya@example.com");

    const gone = await run(RECORD, { kind: "show", id: "nope" }, admin);
    expect(gone.data!.adminRecord).toBeNull();
    expect((await run(RECORD, { kind: "user", id: maya }, admin)).errors?.[0]?.message).toBe(
      "Unknown kind",
    );
  });
});

const HIDE = `mutation ($kind: String!, $id: ID!, $hidden: Boolean!, $reason: String!) {
  adminSetHidden(kind: $kind, id: $id, hidden: $hidden, reason: $reason)
}`;
const EDIT = `mutation ($id: ID!, $reason: String!, $name: String, $latitude: Float, $longitude: Float) {
  adminEditVenue(id: $id, reason: $reason, name: $name, latitude: $latitude, longitude: $longitude)
}`;
const RENEW = `mutation ($id: ID!, $reason: String!) { adminRenewVenue(id: $id, reason: $reason) }`;
const FLAG = `mutation ($kind: String!, $id: ID!, $note: String!) { adminFlag(kind: $kind, id: $id, note: $note) }`;
const FLAGS = `query { adminOpenFlags { id reason by path } }`;
const RESOLVE = `mutation ($id: ID!, $note: String!) { adminResolveFlag(id: $id, note: $note) }`;
const REVEAL = `mutation ($userId: ID!, $reason: String!) { adminRevealEmail(userId: $userId, reason: $reason) }`;
const LOG = `query ($kind: String!, $id: ID!) { adminRecord(kind: $kind, id: $id) { hidden log { action reason by changes open } } }`;

async function newHelper(name: string) {
  const uid = await newUser(name);
  await db().user.update({ where: { id: uid }, data: { role: "HELPER" } });
  return uid;
}

const notices = (userId: string) =>
  db().notification.findMany({
    where: { userId, kind: "ADMIN_CHANGE" },
    orderBy: { createdAt: "asc" },
  });

describe("admin actions", () => {
  it("lets helpers look and hide, but not see emails, put things back or touch staff's things", async () => {
    const { admin, maya, show, venue } = await setUp();
    const helper = await newHelper("helen");

    // Looks, without emails.
    const page = (await run(RECORD, { kind: "player", id: maya }, helper)).data!.adminRecord;
    expect(page.facts.map((f: { label: string }) => f.label)).not.toContain("Email");
    const byEmail = (await run(SEARCH, { text: "maya@example.com" }, helper)).data!.adminSearch;
    expect(byEmail.players).toEqual([]);

    // Hides a player's show: logged, and Maya is told why.
    expect(
      (await run(HIDE, { kind: "show", id: show.id, hidden: true, reason: "Spam" }, helper)).errors,
    ).toBeUndefined();
    expect((await db().event.findUniqueOrThrow({ where: { id: show.id } })).status).toBe("HIDDEN");
    const [notice] = await notices(maya);
    expect(notice?.title).toBe("BardFinder hid your show");
    expect(notice?.body).toContain("Reason: Spam");

    // Can't put it back, edit, or see the flags list.
    expect(
      (await run(HIDE, { kind: "show", id: show.id, hidden: false, reason: "Oops" }, helper))
        .errors?.[0]?.message,
    ).toMatch(/Only admins/);
    expect(
      (await run(EDIT, { id: venue.id, reason: "Typo", name: "X" }, helper)).errors?.[0]?.message,
    ).toBe("Only admins can do that");
    expect((await run(FLAGS, {}, helper)).errors?.[0]?.message).toBe("Admins only");

    // Can't hide what an admin runs.
    const adminShow = await db().event.create({
      data: {
        source: "USER",
        title: "Admin Night",
        artistName: "Boss",
        venueId: venue.id,
        startsAt: new Date(),
        createdById: admin,
      },
    });
    expect(
      (await run(HIDE, { kind: "show", id: adminShow.id, hidden: true, reason: "Spam" }, helper))
        .errors?.[0]?.message,
    ).toMatch(/run by staff/);

    // A player is refused everything.
    expect(
      (await run(HIDE, { kind: "show", id: show.id, hidden: true, reason: "Spam" }, maya))
        .errors?.[0]?.message,
    ).toBe("Admins only");
  });

  it("stops a helper after 20 hides a day", async () => {
    const { show } = await setUp();
    const helper = await newHelper("helen");
    await db().adminAction.createMany({
      data: Array.from({ length: 20 }, (_, i) => ({
        adminId: helper,
        kind: "show",
        targetId: `x${i}`,
        action: "HIDE",
        reason: "Spam",
      })),
    });
    const result = await run(
      HIDE,
      { kind: "show", id: show.id, hidden: true, reason: "Spam" },
      helper,
    );
    expect(result.errors?.[0]?.message).toMatch(/20 things a day/);
  });

  it("puts a show back as it was, and logs who did what", async () => {
    const { admin, show } = await setUp();
    await db().event.update({ where: { id: show.id }, data: { status: "PENDING" } });
    await run(HIDE, { kind: "show", id: show.id, hidden: true, reason: "Checking it" }, admin);
    await run(HIDE, { kind: "show", id: show.id, hidden: false, reason: "Looks fine" }, admin);
    expect((await db().event.findUniqueOrThrow({ where: { id: show.id } })).status).toBe("PENDING");

    const page = (await run(LOG, { kind: "show", id: show.id }, admin)).data!.adminRecord;
    expect(page.hidden).toBe(false);
    expect(page.log.map((l: { action: string }) => l.action)).toEqual(["Put it back", "Hid it"]);
    expect(page.log[0]).toMatchObject({
      by: "boss",
      reason: "Looks fine",
      changes: ["status: HIDDEN → PENDING"],
    });
  });

  it("lets admins edit and renew a venue; the manager is told about edits", async () => {
    const { admin, maya, venue } = await setUp();
    expect(
      (await run(EDIT, { id: venue.id, reason: "Typo in the name", name: "Lookup Hall " }, admin))
        .errors?.[0]?.message,
    ).toBe("Nothing changed");
    expect(
      (await run(EDIT, { id: venue.id, reason: "Pin", latitude: 10, longitude: 10 }, admin))
        .errors?.[0]?.message,
    ).toMatch(/Toronto/);
    expect(
      (
        await run(
          EDIT,
          {
            id: venue.id,
            reason: "It moved",
            name: "Lookup Hall East",
            latitude: 43.66,
            longitude: -79.41,
          },
          admin,
        )
      ).errors,
    ).toBeUndefined();
    const saved = await db().venue.findUniqueOrThrow({ where: { id: venue.id } });
    expect([saved.name, saved.latitude, saved.longitude]).toEqual([
      "Lookup Hall East",
      43.66,
      -79.41,
    ]);
    const [notice] = await notices(maya);
    expect(notice?.body).toBe("Changed on “Lookup Hall East”: name, pin. Reason: It moved");

    expect(
      (await run(RENEW, { id: venue.id, reason: "Called them" }, admin)).errors,
    ).toBeUndefined();
    expect(
      (await db().venue.findUniqueOrThrow({ where: { id: venue.id } })).checkedAt,
    ).not.toBeNull();
    expect((await run(RENEW, { id: venue.id, reason: "x" }, admin)).errors?.[0]?.message).toBe(
      "Say why, in a few words",
    );
  });

  it("lets helpers flag things for admins, and admins see the whole email only by asking", async () => {
    const { admin, maya, venue } = await setUp();
    const helper = await newHelper("helen");
    await run(FLAG, { kind: "venue", id: venue.id, note: "Looks closed" }, helper);
    const flags = (await run(FLAGS, {}, admin)).data!.adminOpenFlags;
    expect(flags).toEqual([
      {
        id: expect.any(String),
        reason: "Looks closed",
        by: "helen",
        path: `/admin/venue/${encodeURIComponent(venue.id)}`,
      },
    ]);
    await run(RESOLVE, { id: flags[0].id, note: "Called, still open" }, admin);
    expect((await run(FLAGS, {}, admin)).data!.adminOpenFlags).toEqual([]);

    expect(
      (await run(REVEAL, { userId: maya, reason: "Helping her sign in" }, helper)).errors?.[0]
        ?.message,
    ).toBe("Only admins can do that");
    expect(
      (await run(REVEAL, { userId: maya, reason: "Helping her sign in" }, admin)).data!
        .adminRevealEmail,
    ).toBe("maya@example.com");
    const log = (await run(LOG, { kind: "player", id: maya }, admin)).data!.adminRecord.log;
    expect(log[0]).toMatchObject({ action: "Looked at the email", reason: "Helping her sign in" });
  });
});

const DELETE = `mutation ($kind: String!, $id: ID!, $reason: String!) { adminDelete(kind: $kind, id: $id, reason: $reason) }`;
const RESTORE = `mutation ($kind: String!, $id: ID!, $reason: String!) { adminRestore(kind: $kind, id: $id, reason: $reason) }`;
const FOREVER = `mutation ($kind: String!, $id: ID!, $reason: String!) { adminDeleteForever(kind: $kind, id: $id, reason: $reason) }`;

describe("admin deleting", () => {
  it("hides first, tells the runner, and can be restored as it was", async () => {
    const { admin, maya, show } = await setUp();
    await db().event.update({ where: { id: show.id }, data: { status: "PENDING" } });
    const when = (await run(DELETE, { kind: "show", id: show.id, reason: "Fake show" }, admin))
      .data!.adminDelete;
    const days = (new Date(when).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
    const hidden = await db().event.findUniqueOrThrow({ where: { id: show.id } });
    expect(hidden.status).toBe("HIDDEN");
    expect((await notices(maya))[0]?.title).toBe("BardFinder removed your show");

    // Hide / Put back leave it alone; search shows it's on its way out.
    expect(
      (await run(HIDE, { kind: "show", id: show.id, hidden: false, reason: "Back" }, admin))
        .errors?.[0]?.message,
    ).toMatch(/Restore it instead/);
    const found = (await run(SEARCH, { text: "lookup night" }, admin)).data!.adminSearch;
    expect(found.shows[0].flags.some((f: string) => f.startsWith("Deleting"))).toBe(true);

    await run(RESTORE, { kind: "show", id: show.id, reason: "It's real" }, admin);
    const back = await db().event.findUniqueOrThrow({ where: { id: show.id } });
    expect([back.status, back.deleteAfter]).toEqual(["PENDING", null]);
    expect((await notices(maya))[1]?.title).toBe("Your show is back");
  });

  it("really deletes after 30 days, and logs it as the daily clean-up", async () => {
    const { admin, band } = await setUp();
    await run(DELETE, { kind: "band", id: band.id, reason: "Spam page" }, admin);
    const { purgeExpired } = await import("../src/server/admin/deletion");
    expect(await purgeExpired()).toBe(0);
    expect(await purgeExpired(new Date(Date.now() + 31 * 86_400_000))).toBe(1);
    expect(await db().artistProfile.findUnique({ where: { id: band.id } })).toBeNull();
    const log = (await run(LOG, { kind: "band", id: band.id }, admin)).data!.adminRecord;
    expect(log).toBeNull();
    const last = await db().adminAction.findFirstOrThrow({
      where: { targetId: band.id },
      orderBy: { createdAt: "desc" },
    });
    expect([last.action, last.adminId, last.reason]).toEqual([
      "DELETE_FOREVER",
      null,
      "30 days passed",
    ]);
  });

  it("deletes forever now; synced venues stay hidden instead; helpers can't delete", async () => {
    const { admin, venue } = await setUp();
    const helper = await newHelper("helen");
    expect(
      (await run(DELETE, { kind: "venue", id: venue.id, reason: "Closed" }, helper)).errors?.[0]
        ?.message,
    ).toBe("Only admins can do that");
    expect(
      (await run(FOREVER, { kind: "venue", id: venue.id, reason: "Test data" }, admin)).data!
        .adminDeleteForever,
    ).toBe(true);
    expect(await db().venue.findUnique({ where: { id: venue.id } })).toBeNull();

    const synced = await db().venue.create({
      data: {
        id: "osm/node/1",
        name: "Synced Bar",
        latitude: 43.65,
        longitude: -79.4,
        venueType: "bar",
        source: "OSM",
      },
    });
    expect(
      (await run(FOREVER, { kind: "venue", id: synced.id, reason: "Closed down" }, admin)).data!
        .adminDeleteForever,
    ).toBe(false);
    const kept = await db().venue.findUniqueOrThrow({ where: { id: synced.id } });
    expect([kept.hidden, kept.deleteAfter]).toEqual([true, null]);
  });
});

const ADJUST = `mutation ($userId: ID!, $reason: String!, $gems: Boolean!, $amount: Int!) { adminAdjustBalance(userId: $userId, reason: $reason, gems: $gems, amount: $amount) }`;
const STAMP = `mutation ($userId: ID!, $reason: String!, $on: Boolean!) { adminSetHostStamp(userId: $userId, reason: $reason, on: $on) }`;
const HELPER = `mutation ($userId: ID!, $reason: String!, $on: Boolean!) { adminSetHelper(userId: $userId, reason: $reason, on: $on) }`;
const SIGN_OUT = `mutation ($userId: ID!, $reason: String!) { adminSignOutEverywhere(userId: $userId, reason: $reason) }`;
const SUSPEND = `mutation ($userId: ID!, $reason: String!, $days: Int) { adminSuspend(userId: $userId, reason: $reason, days: $days) }`;
const LIFT = `mutation ($userId: ID!, $reason: String!) { adminLiftSuspension(userId: $userId, reason: $reason) }`;

describe("admin player tools", () => {
  it("changes points and gems, never below zero, and tells them", async () => {
    const { admin, maya } = await setUp();
    expect(
      (
        await run(
          ADJUST,
          { userId: maya, reason: "Lost check-in", gems: false, amount: 100 },
          admin,
        )
      ).data!.adminAdjustBalance,
    ).toBe(100);
    expect(
      (await run(ADJUST, { userId: maya, reason: "Too many", gems: false, amount: -500 }, admin))
        .errors?.[0]?.message,
    ).toBe("They only have 100");
    expect(
      (await run(ADJUST, { userId: maya, reason: "Prize", gems: true, amount: 5 }, admin)).data!
        .adminAdjustBalance,
    ).toBe(5);
    const entries = await db().pointEntry.findMany({ where: { userId: maya, reason: "ADMIN" } });
    expect(entries.map((e) => [e.currency, e.amount]).sort()).toEqual([
      ["COINS", 5],
      ["POINTS", 100],
    ]);
    expect((await notices(maya)).map((n) => n.title)).toEqual([
      "BardFinder gave you 100 points",
      "BardFinder gave you 5 gems",
    ]);
  });

  it("gives and takes the host stamp, and turns Helper on and off", async () => {
    const { admin, maya } = await setUp();
    await run(STAMP, { userId: maya, reason: "Great shows", on: true }, admin);
    expect(
      (await db().profile.findUniqueOrThrow({ where: { userId: maya } })).approvedHostAt,
    ).not.toBeNull();
    expect(
      (await run(STAMP, { userId: maya, reason: "Again", on: true }, admin)).errors?.[0]?.message,
    ).toBe("They already have it");
    await run(HELPER, { userId: maya, reason: "Hired her", on: true }, admin);
    expect((await db().user.findUniqueOrThrow({ where: { id: maya } })).role).toBe("HELPER");
    // A helper can't use these.
    expect(
      (await run(ADJUST, { userId: admin, reason: "Free gems", gems: true, amount: 5 }, maya))
        .errors?.[0]?.message,
    ).toBe("Only admins can do that");
    await run(HELPER, { userId: maya, reason: "Contract ended", on: false }, admin);
    expect((await db().user.findUniqueOrThrow({ where: { id: maya } })).role).toBe("USER");
  });

  it("never touches admins or yourself", async () => {
    const { admin } = await setUp();
    const other = await newUser("chris", true);
    expect(
      (await run(SUSPEND, { userId: other, reason: "Testing" }, admin)).errors?.[0]?.message,
    ).toBe("Admins can't be changed here");
    expect(
      (await run(SIGN_OUT, { userId: admin, reason: "Testing" }, admin)).errors?.[0]?.message,
    ).toBe("You can't do that to your own account");
  });

  it("suspends: signed out, can't sign in and is told why; lifting lets them back", async () => {
    const { admin, maya } = await setUp();
    const { currentSessionState, suspensionFor } = await import("../src/server/auth/accounts");
    expect(await currentSessionState(maya)).not.toBeNull();
    await run(SIGN_OUT, { userId: maya, reason: "Lost her phone" }, admin);
    expect((await db().user.findUniqueOrThrow({ where: { id: maya } })).sessionVersion).toBe(1);

    expect(
      (await run(SUSPEND, { userId: maya, reason: "Spamming shows", days: 0 }, admin)).errors?.[0]
        ?.message,
    ).toMatch(/Pick 1 to 365/);
    await run(SUSPEND, { userId: maya, reason: "Spamming shows", days: 7 }, admin);
    expect(await currentSessionState(maya)).toBeNull();
    expect(await suspensionFor("maya@example.com")).toMatch(
      /^This account is suspended until .*Reason: Spamming shows/,
    );
    await expect(recordSignIn("maya@example.com", "dev")).rejects.toThrow(/suspended/);
    expect(
      (await run(RECORD, { kind: "player", id: maya }, admin)).data!.adminRecord.flags,
    ).toContain("Suspended");

    await run(LIFT, { userId: maya, reason: "Talked to her" }, admin);
    expect(await currentSessionState(maya)).not.toBeNull();
    expect(await suspensionFor("maya@example.com")).toBeNull();
  });
});

const DASH = `query { adminDashboard { waiting { label value path } week { label value } cleanup { label value } helpers { name hides flags } recent { action what path by } } }`;

describe("admin dashboard", () => {
  it("counts what's waiting and shows helpers' day and the latest actions; admins only", async () => {
    const { admin, show, venue } = await setUp();
    const helper = await newHelper("helen");
    await db().event.update({ where: { id: show.id }, data: { status: "PENDING" } });
    await run(HIDE, { kind: "show", id: show.id, hidden: true, reason: "Spam" }, helper);
    await run(FLAG, { kind: "venue", id: venue.id, note: "Looks closed" }, helper);
    await run(DELETE, { kind: "venue", id: venue.id, reason: "Closed" }, admin);

    expect((await run(DASH, {}, helper)).errors?.[0]?.message).toBe("Admins only");
    const d = (await run(DASH, {}, admin)).data!.adminDashboard;
    const value = (list: { label: string; value: number }[], label: string) =>
      list.find((t) => t.label === label)?.value;
    expect(value(d.waiting, "Flags from helpers")).toBe(1);
    expect(value(d.cleanup, "Deleting (30 days)")).toBe(1);
    expect(value(d.week, "New players")).toBe(3);
    expect(d.helpers).toEqual([{ name: "helen", hides: 1, flags: 1 }]);
    expect(d.recent.map((r: { action: string }) => r.action)).toEqual([
      "Deleted (30 days to undo)",
      "Flagged for an admin",
      "Hid it",
    ]);
    expect(d.recent[0]).toMatchObject({ what: "venue", by: "boss" });
  });
});
