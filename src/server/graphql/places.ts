import { z } from "zod";
import { type Place, PLACE_SEARCH_MAX, PLACE_SEARCH_MIN } from "../../lib/places";
import { TORONTO_BOUNDS } from "../../lib/venue-forms";
import { placeAt, searchPlaces } from "../places";
import { hitLimit } from "../rate-limit";
import type { Builder } from "./builder";
import { badInput, parse, requireUserId } from "./errors";

// The Add Venue form's address box: suggestions as you type, and the words for a dropped pin.
// Signed-in players only, with a per-player limit, since each one asks an outside service.

/** Lookups per player per 10 minutes: plenty for typing a few addresses, not for scraping. */
const LOOKUPS_PER_10_MIN = 120;

const textSchema = z.string().trim().max(PLACE_SEARCH_MAX);
const latitude = z
  .number()
  .min(TORONTO_BOUNDS.south, "BardFinder only covers Toronto for now")
  .max(TORONTO_BOUNDS.north, "BardFinder only covers Toronto for now");
const longitude = z
  .number()
  .min(TORONTO_BOUNDS.west, "BardFinder only covers Toronto for now")
  .max(TORONTO_BOUNDS.east, "BardFinder only covers Toronto for now");

async function countLookup(userId: string) {
  if (await hitLimit(`places:${userId}`, LOOKUPS_PER_10_MIN, 10 * 60_000)) {
    throw badInput("That's a lot of address searches. Try again in a few minutes.");
  }
}

/** A failed outside search reads as "nothing found", so the form still works by hand. */
async function quietly<T>(fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    console.warn("Place search failed", err);
    return fallback;
  }
}

export function addPlacesSchema(builder: Builder) {
  const PlaceRef = builder.objectRef<Place>("Place").implement({
    description: "A spot in Toronto, in words, for the Add Venue address box.",
    fields: (t) => ({
      label: t.exposeString("label"),
      latitude: t.exposeFloat("latitude"),
      longitude: t.exposeFloat("longitude"),
    }),
  });

  builder.queryField("placeSearch", (t) =>
    t.field({
      type: [PlaceRef],
      description:
        "Up to 5 places in Toronto matching the text. `general` leaves house numbers out (house shows).",
      args: { text: t.arg.string({ required: true }), general: t.arg.boolean() },
      resolve: async (_root, args, ctx) => {
        const userId = requireUserId(ctx);
        const text = parse(textSchema, args.text);
        if (text.length < PLACE_SEARCH_MIN) return [];
        await countLookup(userId);
        return quietly([], () => searchPlaces(text, args.general ?? false));
      },
    }),
  );

  builder.queryField("placeAt", (t) =>
    t.field({
      type: PlaceRef,
      nullable: true,
      description: "The words for the spot at a pin, or null when nothing is known there.",
      args: {
        latitude: t.arg.float({ required: true }),
        longitude: t.arg.float({ required: true }),
        general: t.arg.boolean(),
      },
      resolve: async (_root, args, ctx) => {
        const userId = requireUserId(ctx);
        const lat = parse(latitude, args.latitude);
        const lng = parse(longitude, args.longitude);
        await countLookup(userId);
        return quietly(null, () => placeAt(lat, lng, args.general ?? false));
      },
    }),
  );
}
