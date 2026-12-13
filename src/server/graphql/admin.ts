import { isAdminKind } from "../../lib/admin";
import {
  AdminActionError,
  type LogEntry,
  editVenue,
  flag,
  logFor,
  openFlags,
  renewVenue,
  resolveFlag,
  revealEmail,
  setHidden,
} from "../admin/actions";
import {
  type AdminFact,
  type AdminHit,
  type AdminList,
  type AdminRecord,
  type AdminSearch,
  adminRecord,
  adminSearch,
} from "../admin/lookup";
import { deleteForever, restore, softDelete } from "../admin/deletion";
import { dashboard, type DashTile, type HelperDay } from "../admin/dashboard";
import {
  adjustBalance,
  lift,
  restoreAccount,
  setHelper,
  setHostStamp,
  signOutEverywhere,
  suspend,
} from "../admin/players";
import { db } from "../db/client";
import type { Builder } from "./builder";
import { requireStaff } from "./access";
import { badInput, forbidden } from "./errors";

// The admin tools: search everything, a page of facts for one venue, show, player or band, and
// the actions on it. Owners (admins) do everything; helpers search, look, flag and hide a few a
// day, and never see emails. Every action is logged with a reason.

/** Runs an action, turning its refusals into messages for the person. */
async function attempt<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof AdminActionError) throw badInput(err.message);
    throw err;
  }
}

function kindArg(kind: string) {
  if (!isAdminKind(kind)) throw badInput("Unknown kind");
  return kind;
}

export function addAdminSchema(builder: Builder) {
  const HitRef = builder.objectRef<AdminHit>("AdminHit").implement({
    description: "One venue, show, player or band in admin search results or lists.",
    fields: (t) => ({
      kind: t.exposeString("kind", { description: "venue, show, player or band" }),
      id: t.exposeID("id"),
      title: t.exposeString("title"),
      subtitle: t.exposeString("subtitle"),
      flags: t.exposeStringList("flags", {
        description: 'Short warnings such as "Hidden", "Waiting" or "Cancelled".',
      }),
    }),
  });

  const LinkRef = builder.objectRef<NonNullable<AdminFact["link"]>>("AdminLink").implement({
    fields: (t) => ({ kind: t.exposeString("kind"), id: t.exposeID("id") }),
  });

  const FactRef = builder.objectRef<AdminFact>("AdminFact").implement({
    description: "One labelled fact on an admin page.",
    fields: (t) => ({
      label: t.exposeString("label"),
      value: t.exposeString("value"),
      link: t.field({
        type: LinkRef,
        nullable: true,
        description: "The page this fact opens, if any.",
        resolve: (f) => f.link ?? null,
      }),
    }),
  });

  const ListRef = builder.objectRef<AdminList>("AdminList").implement({
    fields: (t) => ({
      title: t.exposeString("title"),
      empty: t.exposeString("empty", { description: "What to say when the list is empty." }),
      items: t.field({ type: [HitRef], resolve: (l) => l.items }),
    }),
  });

  const LogRef = builder.objectRef<LogEntry>("AdminLogEntry").implement({
    description: "One thing an admin or helper did.",
    fields: (t) => ({
      id: t.exposeID("id"),
      action: t.exposeString("action", { description: 'What they did, e.g. "Hid it".' }),
      reason: t.exposeString("reason"),
      by: t.exposeString("by"),
      at: t.expose("at", { type: "DateTime" }),
      changes: t.exposeStringList("changes", { description: '"field: before → after" lines.' }),
      open: t.exposeBoolean("open", { description: "A flag no admin has dealt with yet." }),
    }),
  });

  const VenueFieldsRef = builder
    .objectRef<{
      name: string;
      address: string | null;
      phone: string | null;
      website: string | null;
      instagram: string | null;
      latitude: number;
      longitude: number;
    }>("AdminVenueFields")
    .implement({
      description: "A venue's details as they are now, for the admin edit form.",
      fields: (t) => ({
        name: t.exposeString("name"),
        address: t.exposeString("address", { nullable: true }),
        phone: t.exposeString("phone", { nullable: true }),
        website: t.exposeString("website", { nullable: true }),
        instagram: t.exposeString("instagram", { nullable: true }),
        latitude: t.exposeFloat("latitude"),
        longitude: t.exposeFloat("longitude"),
      }),
    });

  const RecordRef = builder.objectRef<AdminRecord>("AdminRecord").implement({
    description: "Everything admins can see about one venue, show, player or band.",
    fields: (t) => ({
      kind: t.exposeString("kind"),
      id: t.exposeID("id"),
      title: t.exposeString("title"),
      subtitle: t.exposeString("subtitle"),
      flags: t.exposeStringList("flags"),
      hidden: t.boolean({
        description: "Whether it's hidden from the app.",
        resolve: (r) => r.flags.includes("Hidden"),
      }),
      publicPath: t.exposeString("publicPath", {
        nullable: true,
        description: "Its public page in the app, if it has one.",
      }),
      facts: t.field({ type: [FactRef], resolve: (r) => r.facts }),
      lists: t.field({ type: [ListRef], resolve: (r) => r.lists }),
      log: t.field({
        type: [LogRef],
        description: "What admins and helpers have done to it, newest first.",
        resolve: (r) => logFor(r.kind, r.id),
      }),
      venueFields: t.field({
        type: VenueFieldsRef,
        nullable: true,
        description: "For venues: the details the edit form starts from.",
        resolve: (r) =>
          r.kind === "venue"
            ? db().venue.findUnique({
                where: { id: r.id },
                select: {
                  name: true,
                  address: true,
                  phone: true,
                  website: true,
                  instagram: true,
                  latitude: true,
                  longitude: true,
                },
              })
            : null,
      }),
    }),
  });

  const SearchRef = builder.objectRef<AdminSearch>("AdminSearchResults").implement({
    fields: (t) => ({
      venues: t.field({ type: [HitRef], resolve: (s) => s.venues }),
      shows: t.field({ type: [HitRef], resolve: (s) => s.shows }),
      players: t.field({ type: [HitRef], resolve: (s) => s.players }),
      bands: t.field({ type: [HitRef], resolve: (s) => s.bands }),
    }),
  });

  const FlagRef = builder.objectRef<LogEntry & { path: string }>("AdminFlag").implement({
    description: "A helper (or admin) asking an admin to look at something.",
    fields: (t) => ({
      id: t.exposeID("id"),
      reason: t.exposeString("reason"),
      by: t.exposeString("by"),
      at: t.expose("at", { type: "DateTime" }),
      path: t.exposeString("path", { description: "The admin page it's about." }),
    }),
  });

  const TileRef = builder.objectRef<DashTile>("AdminTile").implement({
    fields: (t) => ({
      label: t.exposeString("label"),
      value: t.exposeInt("value"),
      path: t.exposeString("path", { nullable: true }),
    }),
  });
  const HelperDayRef = builder.objectRef<HelperDay>("AdminHelperDay").implement({
    fields: (t) => ({
      id: t.exposeID("id"),
      name: t.exposeString("name"),
      hides: t.exposeInt("hides"),
      flags: t.exposeInt("flags"),
    }),
  });
  const RecentRef = builder
    .objectRef<LogEntry & { path: string; what: string }>("AdminRecentAction")
    .implement({
      fields: (t) => ({
        id: t.exposeID("id"),
        action: t.exposeString("action"),
        reason: t.exposeString("reason"),
        by: t.exposeString("by"),
        at: t.expose("at", { type: "DateTime" }),
        what: t.exposeString("what"),
        path: t.exposeString("path"),
      }),
    });
  type Dash = Awaited<ReturnType<typeof dashboard>>;
  const DashRef = builder.objectRef<Dash>("AdminDashboard").implement({
    fields: (t) => ({
      waiting: t.field({ type: [TileRef], resolve: (d) => d.waiting }),
      week: t.field({ type: [TileRef], resolve: (d) => d.week }),
      cleanup: t.field({ type: [TileRef], resolve: (d) => d.cleanup }),
      helpers: t.field({ type: [HelperDayRef], resolve: (d) => d.helpers }),
      recent: t.field({ type: [RecentRef], resolve: (d) => d.recent }),
    }),
  });

  builder.queryFields((t) => ({
    adminDashboard: t.field({
      type: DashRef,
      description: "Admins: what's waiting, this week's numbers, helpers today, latest actions.",
      resolve: async (_root, _args, ctx) => {
        const { level } = await requireStaff(ctx);
        if (level !== "OWNER") throw forbidden("Admins only");
        return dashboard();
      },
    }),
    adminLevel: t.string({
      nullable: true,
      description: "OWNER for admins, HELPER for helpers, null for everyone else.",
      resolve: async (_root, _args, ctx) => {
        if (!ctx.userId) return null;
        try {
          return (await requireStaff(ctx)).level;
        } catch {
          return null;
        }
      },
    }),
    adminSearch: t.field({
      type: SearchRef,
      description:
        "Admins and helpers: venues (name, address), shows (title, band, show code), players (name, username, friend code; admins also a whole email) and bands, plus whatever a short link opens. Hidden and waiting things too.",
      args: { text: t.arg.string({ required: true }) },
      resolve: async (_root, { text }, ctx) => {
        const { level } = await requireStaff(ctx);
        return adminSearch(text, { emails: level === "OWNER" });
      },
    }),
    adminRecord: t.field({
      type: RecordRef,
      nullable: true,
      description:
        "Admins and helpers: everything about one venue, show, player or band; null if it's gone. Helpers don't see emails.",
      args: { kind: t.arg.string({ required: true }), id: t.arg.id({ required: true }) },
      resolve: async (_root, { kind, id }, ctx) => {
        const { level } = await requireStaff(ctx);
        const record = await adminRecord(kindArg(kind), String(id));
        if (record && level !== "OWNER") {
          record.facts = record.facts.filter((f) => f.label !== "Email");
        }
        return record;
      },
    }),
    adminOpenFlags: t.field({
      type: [FlagRef],
      description: "Admins: flags waiting for an admin, oldest first.",
      resolve: async (_root, _args, ctx) => {
        const { level } = await requireStaff(ctx);
        if (level !== "OWNER") throw forbidden("Admins only");
        return openFlags();
      },
    }),
  }));

  const ownersOnly = async (ctx: Parameters<typeof requireStaff>[0]) => {
    const staff = await requireStaff(ctx);
    if (staff.level !== "OWNER") throw forbidden("Only admins can do that");
    return staff.userId;
  };

  builder.mutationFields((t) => ({
    adminSetHidden: t.boolean({
      description:
        "Hide a venue, show or band page (or put it back), with a reason; whoever runs it is told. Helpers can only hide, a few a day.",
      args: {
        kind: t.arg.string({ required: true }),
        id: t.arg.id({ required: true }),
        hidden: t.arg.boolean({ required: true }),
        reason: t.arg.string({ required: true }),
      },
      resolve: async (_root, { kind, id, hidden, reason }, ctx) => {
        const { userId, level } = await requireStaff(ctx);
        await attempt(() => setHidden(userId, level, kindArg(kind), String(id), hidden, reason));
        return hidden;
      },
    }),
    adminEditVenue: t.boolean({
      description:
        "Admins: correct a venue's details (only the fields given change), with a reason; its manager is told.",
      args: {
        id: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
        name: t.arg.string(),
        address: t.arg.string(),
        phone: t.arg.string(),
        website: t.arg.string(),
        instagram: t.arg.string(),
        latitude: t.arg.float(),
        longitude: t.arg.float(),
      },
      resolve: async (_root, { id, reason, ...edit }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => editVenue(adminId, String(id), edit, reason));
        return true;
      },
    }),
    adminRenewVenue: t.boolean({
      description: "Admins: mark a venue as checked and still open today.",
      args: { id: t.arg.id({ required: true }), reason: t.arg.string({ required: true }) },
      resolve: async (_root, { id, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => renewVenue(adminId, String(id), reason));
        return true;
      },
    }),
    adminFlag: t.boolean({
      description: "Admins and helpers: ask an admin to look at something.",
      args: {
        kind: t.arg.string({ required: true }),
        id: t.arg.id({ required: true }),
        note: t.arg.string({ required: true }),
      },
      resolve: async (_root, { kind, id, note }, ctx) => {
        const { userId } = await requireStaff(ctx);
        await attempt(() => flag(userId, kindArg(kind), String(id), note));
        return true;
      },
    }),
    adminResolveFlag: t.boolean({
      description: "Admins: mark a flag as dealt with.",
      args: { id: t.arg.id({ required: true }), note: t.arg.string({ required: true }) },
      resolve: async (_root, { id, note }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => resolveFlag(adminId, String(id), note));
        return true;
      },
    }),
    adminRevealEmail: t.string({
      description: "Admins: a player's whole email, to help them. Logged with the reason.",
      args: { userId: t.arg.id({ required: true }), reason: t.arg.string({ required: true }) },
      resolve: async (_root, { userId, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        return attempt(() => revealEmail(adminId, String(userId), reason));
      },
    }),
    adminDelete: t.field({
      type: "DateTime",
      description:
        "Admins: delete a venue, show or band page. It's hidden now and really deleted after 30 days unless restored. Returns when.",
      args: {
        kind: t.arg.string({ required: true }),
        id: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
      },
      resolve: async (_root, { kind, id, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        return attempt(() => softDelete(adminId, kindArg(kind), String(id), reason));
      },
    }),
    adminRestore: t.boolean({
      description: "Admins: stop a deletion and put it back as it was.",
      args: {
        kind: t.arg.string({ required: true }),
        id: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
      },
      resolve: async (_root, { kind, id, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => restore(adminId, kindArg(kind), String(id), reason));
        return true;
      },
    }),
    adminDeleteForever: t.boolean({
      description:
        "Admins: delete it now, for good. False for synced venues, which stay hidden instead (a sync would bring them back).",
      args: {
        kind: t.arg.string({ required: true }),
        id: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
      },
      resolve: async (_root, { kind, id, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        return attempt(() => deleteForever(adminId, kindArg(kind), String(id), reason));
      },
    }),
    adminAdjustBalance: t.int({
      description: "Admins: add (or, negative, take) points or gems. Returns the new balance.",
      args: {
        userId: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
        gems: t.arg.boolean({ required: true }),
        amount: t.arg.int({ required: true }),
      },
      resolve: async (_root, { userId, reason, gems, amount }, ctx) => {
        const adminId = await ownersOnly(ctx);
        return attempt(() =>
          adjustBalance(adminId, String(userId), gems ? "COINS" : "POINTS", amount, reason),
        );
      },
    }),
    adminSetHostStamp: t.boolean({
      description: "Admins: give or take the Approved Host stamp.",
      args: {
        userId: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
        on: t.arg.boolean({ required: true }),
      },
      resolve: async (_root, { userId, reason, on }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => setHostStamp(adminId, String(userId), on, reason));
        return on;
      },
    }),
    adminSetHelper: t.boolean({
      description: "Admins: make a player a Helper, or turn Helper off.",
      args: {
        userId: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
        on: t.arg.boolean({ required: true }),
      },
      resolve: async (_root, { userId, reason, on }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => setHelper(adminId, String(userId), on, reason));
        return on;
      },
    }),
    adminSignOutEverywhere: t.boolean({
      description: "Admins: end every session a player has.",
      args: { userId: t.arg.id({ required: true }), reason: t.arg.string({ required: true }) },
      resolve: async (_root, { userId, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => signOutEverywhere(adminId, String(userId), reason));
        return true;
      },
    }),
    adminSuspend: t.field({
      type: "DateTime",
      description:
        "Admins: sign a player out and stop them signing in for some days (null: until lifted). Returns until when.",
      args: {
        userId: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
        days: t.arg.int(),
      },
      resolve: async (_root, { userId, reason, days }, ctx) => {
        const adminId = await ownersOnly(ctx);
        return attempt(() => suspend(adminId, String(userId), days ?? null, reason));
      },
    }),
    adminLiftSuspension: t.boolean({
      description: "Admins: let a suspended player sign in again.",
      args: { userId: t.arg.id({ required: true }), reason: t.arg.string({ required: true }) },
      resolve: async (_root, { userId, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => lift(adminId, String(userId), reason));
        return true;
      },
    }),
    adminRestoreAccount: t.boolean({
      description: "Admins: undo a player's own account deletion (inside its 30 days).",
      args: {
        userId: t.arg.id({ required: true }),
        reason: t.arg.string({ required: true }),
      },
      resolve: async (_root, { userId, reason }, ctx) => {
        const adminId = await ownersOnly(ctx);
        await attempt(() => restoreAccount(adminId, String(userId), reason));
        return true;
      },
    }),
  }));
}
