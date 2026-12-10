import { z } from "zod";
import { EVENT_GENRES } from "../../lib/events";
import {
  SEARCH_ARTISTS_MAX,
  SEARCH_EVENTS_MAX,
  SEARCH_TEXT_MAX,
  SEARCH_VENUES_MAX,
} from "../../lib/search";
import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { torontoDayRange, VISIBLE_VENUE } from "../venues/queries";
import type { Builder } from "./builder";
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
