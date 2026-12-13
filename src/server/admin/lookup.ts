// The admin look-up: one search across venues, shows, players and bands, and a page of facts for
// each. Read-only. Admins see hidden and waiting things too. An account's email is matched only
// when the whole address is typed, and is only ever shown part-hidden.

import type { Prisma } from "../../generated/prisma/client";
import {
  ADMIN_SEARCH_MAX,
  ADMIN_SEARCH_MIN,
  type AdminKind,
  looksLikeEmail,
  maskEmail,
} from "../../lib/admin";
import { normaliseFriendCode } from "../../lib/friends";
import { cleanHandle } from "../../lib/handles";
import { isShowCode } from "../../lib/hosting";
import { db } from "../db/client";

/** One line in the search results or in a list on a page. */
export type AdminHit = {
  kind: AdminKind;
  id: string;
  title: string;
  subtitle: string;
  /** Short warnings: "Hidden", "Waiting", "Cancelled"… */
  flags: string[];
};

/** One fact on a page; `link` makes it open another page. */
export type AdminFact = {
  label: string;
  value: string;
  link?: { kind: AdminKind; id: string } | null;
};

export type AdminList = { title: string; items: AdminHit[]; empty: string };

export type AdminRecord = {
  kind: AdminKind;
  id: string;
  title: string;
  subtitle: string;
  flags: string[];
  facts: AdminFact[];
  lists: AdminList[];
  /** Where the public page is, if there is one. */
  publicPath: string | null;
};

export type AdminSearch = {
  venues: AdminHit[];
  shows: AdminHit[];
  players: AdminHit[];
  bands: AdminHit[];
};

const contains = (text: string) => ({ contains: text, mode: "insensitive" as const });

const day = (d: Date | null | undefined) =>
  d
    ? d.toLocaleString("en-CA", {
        timeZone: "America/Toronto",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

// ── Hits ──────────────────────────────────────────────────────────────────────────────────────

const VENUE_HIT = {
  id: true,
  name: true,
  address: true,
  hidden: true,
  active: true,
  approved: true,
  removalRequestedAt: true,
  deleteAfter: true,
} satisfies Prisma.VenueSelect;

/** "Deleting Jan 12" for things an admin deleted (30 days to restore). */
export const deletingFlag = (d: Date | null) =>
  d
    ? `Deleting ${d.toLocaleDateString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric" })}`
    : null;

function venueFlags(v: Prisma.VenueGetPayload<{ select: typeof VENUE_HIT }>) {
  const flags: string[] = [];
  if (!v.approved) flags.push("Waiting");
  if (v.hidden) flags.push("Hidden");
  if (!v.active) flags.push("Closed");
  if (v.removalRequestedAt) flags.push("Left to admins");
  const deleting = deletingFlag(v.deleteAfter);
  if (deleting) flags.push(deleting);
  return flags;
}

const venueHit = (v: Prisma.VenueGetPayload<{ select: typeof VENUE_HIT }>): AdminHit => ({
  kind: "venue",
  id: v.id,
  title: v.name,
  subtitle: v.address ?? "No address",
  flags: venueFlags(v),
});

const SHOW_HIT = {
  id: true,
  title: true,
  startsAt: true,
  status: true,
  deleteAfter: true,
  venue: { select: { name: true } },
} satisfies Prisma.EventSelect;

const STATUS_FLAG: Record<string, string | null> = {
  ACTIVE: null,
  CANCELLED: "Cancelled",
  HIDDEN: "Hidden",
  PENDING: "Waiting",
};

const showHit = (e: Prisma.EventGetPayload<{ select: typeof SHOW_HIT }>): AdminHit => ({
  kind: "show",
  id: e.id,
  title: e.title,
  subtitle: `${day(e.startsAt)} · ${e.venue.name}`,
  flags: [
    e.status in STATUS_FLAG ? STATUS_FLAG[e.status] : e.status,
    e.startsAt < new Date() ? "Past" : null,
    deletingFlag(e.deleteAfter),
  ].filter((f): f is string => !!f),
});

const PLAYER_HIT = {
  id: true,
  username: true,
  role: true,
  suspendedUntil: true,
  deleteAfter: true,
  profile: { select: { playerName: true, level: true, friendCode: true } },
} satisfies Prisma.UserSelect;

const playerHit = (u: Prisma.UserGetPayload<{ select: typeof PLAYER_HIT }>): AdminHit => ({
  kind: "player",
  id: u.id,
  title: u.profile?.playerName ?? u.username,
  subtitle: `@${u.username} · Lv ${u.profile?.level ?? 1} · ${u.profile?.friendCode ?? "no code"}`,
  flags: playerFlags(u),
});

/** Admin / Helper / Suspended tags for a player. */
function playerFlags(u: { role: string; suspendedUntil: Date | null; deleteAfter: Date | null }) {
  const flags: string[] = [];
  if (u.role === "ADMIN") flags.push("Admin");
  if (u.role === "HELPER") flags.push("Helper");
  if (u.suspendedUntil && u.suspendedUntil > new Date()) flags.push("Suspended");
  const deleting = deletingFlag(u.deleteAfter);
  if (deleting) flags.push(`${deleting} (they asked)`);
  return flags;
}

const BAND_HIT = {
  id: true,
  name: true,
  genre: true,
  hidden: true,
  deleteAfter: true,
  _count: { select: { followers: true } },
} satisfies Prisma.ArtistProfileSelect;

const bandHit = (a: Prisma.ArtistProfileGetPayload<{ select: typeof BAND_HIT }>): AdminHit => ({
  kind: "band",
  id: a.id,
  title: a.name,
  subtitle: `${a.genre} · ${a._count.followers} follower${a._count.followers === 1 ? "" : "s"}`,
  flags: [a.hidden ? "Hidden" : null, deletingFlag(a.deleteAfter)].filter((f): f is string => !!f),
});

// ── Search ────────────────────────────────────────────────────────────────────────────────────

const dedupe = (hits: AdminHit[]) => {
  const seen = new Set<string>();
  return hits.filter((h) => !seen.has(h.id) && seen.add(h.id)).slice(0, ADMIN_SEARCH_MAX);
};

/**
 * Venues by name or address; shows by title, band or show code; players by name, username,
 * friend code or whole email; bands by name. A short link (bard.website/maya) finds what it opens.
 */
export async function adminSearch(
  typed: string,
  { emails }: { emails: boolean } = { emails: true },
): Promise<AdminSearch> {
  const text = typed.trim().replace(/^@/, "");
  const empty: AdminSearch = { venues: [], shows: [], players: [], bands: [] };
  if (text.length < ADMIN_SEARCH_MIN) return empty;
  const take = ADMIN_SEARCH_MAX;

  // A short link or a link name: the thing it opens comes first.
  const linkName = cleanHandle(text.replace(/^(https?:\/\/)?[^/\s]+\.[a-z]{2,}\//i, ""));
  const handle = linkName
    ? await db().handle.findUnique({
        where: { name: linkName },
        select: {
          venue: { select: VENUE_HIT },
          artist: { select: BAND_HIT },
          host: { select: PLAYER_HIT },
        },
      })
    : null;
  const code = text.toLowerCase();
  const byCode = isShowCode(code)
    ? await db().event.findUnique({ where: { showCode: code }, select: SHOW_HIT })
    : null;
  const friendCode = normaliseFriendCode(text);
  const email = emails && looksLikeEmail(text) ? text.toLowerCase() : null;

  const [venues, shows, players, bands] = await Promise.all([
    db().venue.findMany({
      where: { OR: [{ name: contains(text) }, { address: contains(text) }] },
      select: VENUE_HIT,
      orderBy: { name: "asc" },
      take,
    }),
    db().event.findMany({
      where: { OR: [{ title: contains(text) }, { artistName: contains(text) }] },
      select: SHOW_HIT,
      orderBy: { startsAt: "desc" },
      take,
    }),
    db().user.findMany({
      where: {
        OR: [
          { username: contains(text) },
          { profile: { playerName: contains(text) } },
          ...(friendCode ? [{ profile: { friendCode } }] : []),
          // Whole email only: typing part of one finds nobody.
          ...(email ? [{ email: { equals: email, mode: "insensitive" as const } }] : []),
        ],
      },
      select: PLAYER_HIT,
      orderBy: { username: "asc" },
      take,
    }),
    db().artistProfile.findMany({
      where: { name: contains(text) },
      select: BAND_HIT,
      orderBy: { name: "asc" },
      take,
    }),
  ]);

  return {
    venues: dedupe([...(handle?.venue ? [venueHit(handle.venue)] : []), ...venues.map(venueHit)]),
    shows: dedupe([...(byCode ? [showHit(byCode)] : []), ...shows.map(showHit)]),
    players: dedupe([...(handle?.host ? [playerHit(handle.host)] : []), ...players.map(playerHit)]),
    bands: dedupe([...(handle?.artist ? [bandHit(handle.artist)] : []), ...bands.map(bandHit)]),
  };
}

// ── Pages ─────────────────────────────────────────────────────────────────────────────────────

const fact = (
  label: string,
  value: string | number | null | undefined,
  link?: AdminFact["link"],
) => ({
  label,
  value: value === null || value === undefined || value === "" ? "—" : String(value),
  link: link ?? null,
});

const RECENT = 10;

async function venueRecord(id: string): Promise<AdminRecord | null> {
  const v = await db().venue.findUnique({
    where: { id },
    include: {
      owner: { select: PLAYER_HIT },
      handle: { select: { name: true } },
      _count: {
        select: { checkIns: true, events: true, claims: true, supportRequests: true },
      },
    },
  });
  if (!v) return null;
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    db().event.findMany({
      where: { venueId: id, startsAt: { gte: now } },
      select: SHOW_HIT,
      orderBy: { startsAt: "asc" },
      take: RECENT,
    }),
    db().event.findMany({
      where: { venueId: id, startsAt: { lt: now } },
      select: SHOW_HIT,
      orderBy: { startsAt: "desc" },
      take: RECENT,
    }),
  ]);
  return {
    kind: "venue",
    id: v.id,
    title: v.name,
    subtitle: v.address ?? "No address",
    flags: venueFlags(v),
    publicPath: `/venue/${v.id}`,
    facts: [
      fact(
        "Runs it",
        v.owner ? (v.owner.profile?.playerName ?? v.owner.username) : "Nobody",
        v.owner ? { kind: "player", id: v.owner.id } : null,
      ),
      fact("Short link", v.handle ? `/${v.handle.name}` : null),
      fact("Type", v.venueType),
      fact(
        "Came from",
        {
          SEED: "Starter list",
          OSM: "OpenStreetMap",
          TICKETMASTER: "Ticketmaster",
          USER: "Added by a player",
        }[v.source],
      ),
      fact("Pin", `${v.latitude.toFixed(5)}, ${v.longitude.toFixed(5)}`),
      fact("Phone", v.phone),
      fact("Website", v.website),
      fact("Instagram", v.instagram),
      fact("Shows (all time)", v._count.events),
      fact("Check-ins (all time)", v._count.checkIns),
      fact("Claims", v._count.claims),
      fact("Help requests", v._count.supportRequests),
      fact("Previous manager", v.formerOwnerUsername),
      fact("Added", day(v.createdAt)),
      fact("Last changed", day(v.updatedAt)),
      fact("Checked open", v.checkedAt ? day(v.checkedAt) : "Never"),
    ],
    lists: [
      { title: "Coming up", items: upcoming.map(showHit), empty: "No shows coming up." },
      { title: "Recent shows", items: past.map(showHit), empty: "No past shows." },
    ],
  };
}

async function showRecord(id: string): Promise<AdminRecord | null> {
  const e = await db().event.findUnique({
    where: { id },
    include: {
      venue: { select: VENUE_HIT },
      createdBy: { select: PLAYER_HIT },
      lineup: { include: { artist: { select: BAND_HIT } }, orderBy: { position: "asc" } },
      reports: { where: { status: "PENDING" }, select: { reason: true } },
      _count: { select: { rsvps: true, waitlist: true, checkIns: true, reports: true } },
    },
  });
  if (!e) return null;
  const price =
    e.priceMinCents === null
      ? e.pwyc
        ? "Pay what you can"
        : "Free"
      : `$${(e.priceMinCents / 100).toFixed(2)}${e.priceMaxCents && e.priceMaxCents !== e.priceMinCents ? `–$${(e.priceMaxCents / 100).toFixed(2)}` : ""}`;
  return {
    kind: "show",
    id: e.id,
    title: e.title,
    subtitle: `${day(e.startsAt)} · ${e.venue.name}`,
    flags: showHit({ ...e, venue: e.venue }).flags,
    publicPath: `/event/${e.id}`,
    facts: [
      fact("Band", e.artistName),
      fact("Where", e.venue.name, { kind: "venue", id: e.venue.id }),
      fact(
        "Posted by",
        e.createdBy ? (e.createdBy.profile?.playerName ?? e.createdBy.username) : "Imported",
        e.createdBy ? { kind: "player", id: e.createdBy.id } : null,
      ),
      fact("Starts", day(e.startsAt)),
      fact("Doors", day(e.doorsAt)),
      fact("Ends", day(e.endsAt)),
      fact("Price", price),
      fact("Age", e.ageLimit ?? "All ages"),
      fact("Capacity", e.capacity),
      fact("Going", e._count.rsvps),
      fact("Waitlist", e._count.waitlist),
      fact("Check-ins", e._count.checkIns),
      fact("Show code", e.showCode),
      fact(
        "Reports",
        `${e._count.reports} (${e.reports.length} open${e.reports.length ? `: ${e.reports.map((r) => r.reason).join(", ")}` : ""})`,
      ),
      fact(
        "Came from",
        { USER: "Posted by a player", TICKETMASTER: "Ticketmaster", SAMPLE: "Sample" }[e.source],
      ),
      fact("Posted", day(e.createdAt)),
      fact("Last changed", day(e.updatedAt)),
    ],
    lists: [
      {
        title: "Lineup",
        items: e.lineup.map((s) => ({
          ...bandHit(s.artist),
          flags: [
            ...bandHit(s.artist).flags,
            ...(s.status === "CONFIRMED"
              ? []
              : [
                  s.status === "INVITED"
                    ? "Invited"
                    : s.status === "REQUESTED"
                      ? "Asked"
                      : s.status,
                ]),
          ],
        })),
        empty: "No bands on the lineup.",
      },
    ],
  };
}

async function playerRecord(id: string): Promise<AdminRecord | null> {
  const u = await db().user.findUnique({
    where: { id },
    include: {
      profile: true,
      artistProfile: { select: BAND_HIT },
      hostHandle: { select: { name: true } },
      ownedVenues: { select: VENUE_HIT, orderBy: { name: "asc" }, take: RECENT },
      _count: {
        select: {
          checkIns: true,
          events: true,
          rsvps: true,
          showReports: true,
          supportRequests: true,
          friendsAsked: true,
          friendsAskedBy: true,
        },
      },
    },
  });
  if (!u) return null;
  const [hosted, reportsAgainst] = await Promise.all([
    db().event.findMany({
      where: { createdById: id },
      select: SHOW_HIT,
      orderBy: { startsAt: "desc" },
      take: RECENT,
    }),
    db().showReport.count({ where: { event: { createdById: id } } }),
  ]);
  const p = u.profile;
  return {
    kind: "player",
    id: u.id,
    title: p?.playerName ?? u.username,
    subtitle: `@${u.username}`,
    flags: [
      ...playerFlags(u),
      ...(p?.approvedHostAt ? ["Approved host"] : []),
      ...(u.emailVerifiedAt ? [] : ["Email not confirmed"]),
      ...(p?.characterCreated ? [] : ["No character yet"]),
    ],
    // Their profile as friends see it (admins can open anyone's).
    publicPath: p ? `/friends/${u.id}` : null,
    facts: [
      fact("Email", maskEmail(u.email)),
      fact("Friend code", p?.friendCode),
      fact(
        "Suspended",
        u.suspendedUntil && u.suspendedUntil > new Date()
          ? u.suspendedUntil.getFullYear() > 9000
            ? `Until lifted. ${u.suspendReason ?? ""}`
            : `Until ${day(u.suspendedUntil)}. ${u.suspendReason ?? ""}`
          : null,
      ),
      fact("Level", p ? `${p.level} (${p.xp} XP)` : null),
      fact("Points", p?.points),
      fact("Gems", p?.coins),
      fact("Host stamp", p?.approvedHostAt ? `Since ${day(p.approvedHostAt)}` : "No"),
      fact("Host link", u.hostHandle ? `/${u.hostHandle.name}` : null),
      fact(
        "Band",
        u.artistProfile?.name,
        u.artistProfile ? { kind: "band", id: u.artistProfile.id } : null,
      ),
      fact("Check-ins", u._count.checkIns),
      fact("Going to (all time)", u._count.rsvps),
      fact("Shows posted", u._count.events),
      fact("Reports on their shows", reportsAgainst),
      fact("Reports they made", u._count.showReports),
      fact("Friends asked + asked by", u._count.friendsAsked + u._count.friendsAskedBy),
      fact("Help requests", u._count.supportRequests),
      fact("Joined", day(u.createdAt)),
      fact("Last active", day(u.lastActiveAt)),
    ],
    lists: [
      { title: "Venues they run", items: u.ownedVenues.map(venueHit), empty: "None." },
      { title: "Shows they posted", items: hosted.map(showHit), empty: "None." },
    ],
  };
}

async function bandRecord(id: string): Promise<AdminRecord | null> {
  const a = await db().artistProfile.findUnique({
    where: { id },
    include: {
      user: { select: PLAYER_HIT },
      handle: { select: { name: true } },
      _count: { select: { followers: true, slots: true } },
    },
  });
  if (!a) return null;
  const slots = await db().lineupSlot.findMany({
    where: { artistId: id },
    select: { event: { select: SHOW_HIT } },
    orderBy: { event: { startsAt: "desc" } },
    take: RECENT,
  });
  return {
    kind: "band",
    id: a.id,
    title: a.name,
    subtitle: a.genre,
    flags: bandHit(a).flags,
    publicPath: `/artists/${a.id}`,
    facts: [
      fact("Page run by", a.user.profile?.playerName ?? a.user.username, {
        kind: "player",
        id: a.user.id,
      }),
      fact("Short link", a.handle ? `/${a.handle.name}` : null),
      fact("Followers", a._count.followers),
      fact("Shows (all time)", a._count.slots),
      fact("Made", day(a.createdAt)),
      fact("Last changed", day(a.updatedAt)),
    ],
    lists: [{ title: "Shows", items: slots.map((s) => showHit(s.event)), empty: "No shows yet." }],
  };
}

/** Everything about one thing, or null if it's gone. */
export function adminRecord(kind: AdminKind, id: string): Promise<AdminRecord | null> {
  switch (kind) {
    case "venue":
      return venueRecord(id);
    case "show":
      return showRecord(id);
    case "player":
      return playerRecord(id);
    case "band":
      return bandRecord(id);
  }
}
