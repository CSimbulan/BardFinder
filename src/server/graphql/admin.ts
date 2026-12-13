import { isAdminKind } from "../../lib/admin";
import {
  type AdminFact,
  type AdminHit,
  type AdminList,
  type AdminRecord,
  type AdminSearch,
  adminRecord,
  adminSearch,
} from "../admin/lookup";
import type { Builder } from "./builder";
import { requireAdmin } from "./access";
import { badInput } from "./errors";

// The admin look-up: search everything, and a page of facts for one venue, show, player or band.
// Admins only, read-only. Emails are matched only whole and shown part-hidden.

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

  const RecordRef = builder.objectRef<AdminRecord>("AdminRecord").implement({
    description: "Everything admins can see about one venue, show, player or band.",
    fields: (t) => ({
      kind: t.exposeString("kind"),
      id: t.exposeID("id"),
      title: t.exposeString("title"),
      subtitle: t.exposeString("subtitle"),
      flags: t.exposeStringList("flags"),
      publicPath: t.exposeString("publicPath", {
        nullable: true,
        description: "Its public page in the app, if it has one.",
      }),
      facts: t.field({ type: [FactRef], resolve: (r) => r.facts }),
      lists: t.field({ type: [ListRef], resolve: (r) => r.lists }),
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

  builder.queryFields((t) => ({
    adminSearch: t.field({
      type: SearchRef,
      description:
        "Admins: venues (name, address), shows (title, band, show code), players (name, username, friend code, whole email) and bands, plus whatever a short link opens. Hidden and waiting things too.",
      args: { text: t.arg.string({ required: true }) },
      resolve: async (_root, { text }, ctx) => {
        await requireAdmin(ctx);
        return adminSearch(text);
      },
    }),
    adminRecord: t.field({
      type: RecordRef,
      nullable: true,
      description: "Admins: everything about one venue, show, player or band; null if it's gone.",
      args: { kind: t.arg.string({ required: true }), id: t.arg.id({ required: true }) },
      resolve: async (_root, { kind, id }, ctx) => {
        await requireAdmin(ctx);
        if (!isAdminKind(kind)) throw badInput("Unknown kind");
        return adminRecord(kind, String(id));
      },
    }),
  }));
}
