import { z } from "zod";
import { EVENT_GENRES } from "../../lib/events";
import { addDays, torontoDay } from "../../lib/toronto-time";
import {
  rankSuggestedShows,
  SEARCH_ARTISTS_MAX,
  SEARCH_EVENTS_MAX,
  SEARCH_TEXT_MAX,
  SEARCH_VENUES_MAX,
  SUGGESTED_PER_KIND,
  SUGGESTION_DAYS,
} from "../../lib/search";
import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import type { Builder } from "./builder";
import type { Context } from "./context";
import { parse } from "./errors";
import { LISTED_EVENT } from "./events";

// The Search page: one search across venues, upcoming shows and artist profiles, by text and/or
// genre. Players aren't searchable (friends find each other by code). Only what anyone can already
// see is returned: visible venues, listed upcoming shows, artist profiles that aren't hidden.

/** What to look for. Both null: nothing matches. */
type Search = { text: string | null; genre: string | null };

const textSchema = z
  .string()
  .trim()
  .max(SEARCH_TEXT_MAX, `Searches are at most ${SEARCH_TEXT_MAX} characters`);
const genreSchema = z.enum(EVENT_GENRES, { error: "Pick a genre from the list" });

const contains = (text: string) => ({ contains: text, mode: "insensitive" as const });

/** Listed shows in the next SUGGESTION_DAYS days (today included). */
function suggestionWindow(): Prisma.EventWhereInput {
  return {
    ...LISTED_EVENT,
    startsAt: {
      gte: torontoDayRange().gte,
      lt: torontoDayRange(addDays(torontoDay(), SUGGESTION_DAYS - 1)).lt,
    },
  };
}

/** The signed-in player's favourite genres ([] when signed out). */
async function favoriteGenres(ctx: Context): Promise<string[]> {
  if (!ctx.userId) return [];
  const profile = await db().profile.findUnique({
    where: { userId: ctx.userId },
    select: { favoriteGenres: true },
  });
  return profile?.favoriteGenres ?? [];
}

/** Rows fetched by id, put back in the order of `ids`. */
function inOrder<T extends { id: string }>(rows: T[], ids: string[]): T[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Adds the search query to the schema being built. */
export function addSearchSchema(builder: Builder) {
  const SearchRef = builder.objectRef<Search>("SearchResults").implement({
    description:
      "What matched a search. Text matches names (and addresses, show titles); a genre matches shows and artists.",
    fields: (t) => ({
      venues: t.prismaField({
        type: ["Venue"],
        description:
          "Visible venues whose name matches the text, then those whose address does (genre doesn't apply).",
        resolve: async (query, { text }) => {
          if (!text) return [];
          // Names first: "queen" should find Queen's Pub before every bar on Queen Street.
          const named = await db().venue.findMany({
            ...query,
            where: { ...VISIBLE_VENUE, name: contains(text) },
            orderBy: { name: "asc" },
            take: SEARCH_VENUES_MAX,
          });
          if (named.length >= SEARCH_VENUES_MAX) return named;
          const onStreet = await db().venue.findMany({
            ...query,
            where: {
              ...VISIBLE_VENUE,
              address: contains(text),
              NOT: { name: contains(text) },
            },
            orderBy: { name: "asc" },
            take: SEARCH_VENUES_MAX - named.length,
          });
          return [...named, ...onStreet];
        },
      }),
      events: t.prismaField({
        type: ["Event"],
        description:
          "Listed shows from today on whose title, artist or venue matches, earliest first.",
        resolve: (query, { text, genre }) => {
          if (!text && !genre) return [];
          const where: Prisma.EventWhereInput[] = [
            LISTED_EVENT,
            { startsAt: { gte: torontoDayRange().gte } },
          ];
          if (text) {
            where.push({
              OR: [
                { title: contains(text) },
                { artistName: contains(text) },
                { venue: { name: contains(text) } },
              ],
            });
          }
          if (genre) where.push({ genres: { has: genre } });
          return db().event.findMany({
            ...query,
            where: { AND: where },
            orderBy: { startsAt: "asc" },
            take: SEARCH_EVENTS_MAX,
          });
        },
      }),
      artists: t.prismaField({
        type: ["ArtistProfile"],
        description:
          "Artist profiles (not hidden) whose name matches the text, in the genre if one is given.",
        resolve: (query, { text, genre }) =>
          !text && !genre
            ? []
            : db().artistProfile.findMany({
                ...query,
                where: {
                  hidden: false,
                  ...(text ? { name: contains(text) } : {}),
                  ...(genre ? { genre } : {}),
                },
                orderBy: { name: "asc" },
                take: SEARCH_ARTISTS_MAX,
              }),
      }),
    }),
  });

  const SuggestionsRef = builder.objectRef<Record<string, never>>("SearchSuggestions").implement({
    description: `What the Search page recommends before anything is typed: the next ${SUGGESTION_DAYS} days.`,
    fields: (t) => ({
      events: t.prismaField({
        type: ["Event"],
        description:
          "Shows this week: in the player's favourite genres first, then the most people going.",
        resolve: async (query, _root, _args, ctx) => {
          const [candidates, liked] = await Promise.all([
            db().event.findMany({
              where: suggestionWindow(),
              select: {
                id: true,
                genres: true,
                startsAt: true,
                _count: { select: { rsvps: true } },
              },
              orderBy: { startsAt: "asc" },
              take: 200,
            }),
            favoriteGenres(ctx),
          ]);
          const ids = rankSuggestedShows(
            candidates.map((e) => ({ ...e, going: e._count.rsvps })),
            liked,
          )
            .slice(0, SUGGESTED_PER_KIND)
            .map((e) => e.id);
          return inOrder(await db().event.findMany({ ...query, where: { id: { in: ids } } }), ids);
        },
      }),
      venues: t.prismaField({
        type: ["Venue"],
        description: "The venues with the most shows this week.",
        resolve: async (query) => {
          const busiest = await db().event.groupBy({
            by: ["venueId"],
            where: suggestionWindow(),
            _count: { _all: true },
            orderBy: [{ _count: { venueId: "desc" } }, { venueId: "asc" }],
            take: SUGGESTED_PER_KIND,
          });
          const ids = busiest.map((row) => row.venueId);
          return inOrder(await db().venue.findMany({ ...query, where: { id: { in: ids } } }), ids);
        },
      }),
      artists: t.prismaField({
        type: ["ArtistProfile"],
        description:
          "Artists on a lineup this week, in the player's favourite genres first; newest profiles fill any gap.",
        resolve: async (query, _root, _args, ctx) => {
          const liked = await favoriteGenres(ctx);
          const playing = await db().artistProfile.findMany({
            where: {
              hidden: false,
              slots: { some: { status: "CONFIRMED", event: suggestionWindow() } },
            },
            select: { id: true, genre: true },
            orderBy: { name: "asc" },
            take: 100,
          });
          const ranked = [
            ...playing.filter((a) => liked.includes(a.genre)),
            ...playing.filter((a) => !liked.includes(a.genre)),
          ].map((a) => a.id);
          if (ranked.length < SUGGESTED_PER_KIND) {
            const newest = await db().artistProfile.findMany({
              where: { hidden: false, id: { notIn: ranked } },
              select: { id: true },
              orderBy: { createdAt: "desc" },
              take: SUGGESTED_PER_KIND - ranked.length,
            });
            ranked.push(...newest.map((a) => a.id));
          }
          const ids = ranked.slice(0, SUGGESTED_PER_KIND);
          return inOrder(
            await db().artistProfile.findMany({ ...query, where: { id: { in: ids } } }),
            ids,
          );
        },
      }),
    }),
  });

  builder.queryField("searchSuggestions", (t) =>
    t.field({
      type: SuggestionsRef,
      description: "Recommendations for the Search page before anything is typed.",
      resolve: () => ({}),
    }),
  );

  builder.queryField("search", (t) =>
    t.field({
      type: SearchRef,
      description:
        "Search venues, upcoming shows and artists. Text shorter than 2 characters is ignored; with neither text nor genre, nothing matches.",
      args: { text: t.arg.string(), genre: t.arg.string() },
      resolve: (_root, args) => {
        const typed = args.text ? parse(textSchema, args.text) : "";
        const genre = args.genre ? parse(genreSchema, args.genre) : null;
        return { text: typed.length >= 2 ? typed : null, genre };
      },
    }),
  );
}
