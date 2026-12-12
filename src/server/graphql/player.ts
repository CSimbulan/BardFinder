import {
  characterSchema,
  favoriteGenresSchema,
  newPlayerGenresSchema,
  parseCharacter,
  playerNameSchema,
  type Character,
} from "../../lib/character";
import {
  parseEquipped,
  storeEmote,
  storeItem,
  type EquippedIds,
  type Slot,
} from "../../lib/store-catalog";
import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db/client";
import { lockProfile } from "../db/locks";
import type { Builder } from "./builder";
import { badInput, notFound, parse, requireUserId } from "./errors";

// The player's character, profile and the store. Every rule is checked here: the browser only
// asks. Purchases lock the profile row (lockProfile), so parallel requests can't overspend.

/** EquippedIds as a JSON object for Prisma (empty slots left out). */
const equippedJson = (equipped: EquippedIds): Prisma.InputJsonObject =>
  Object.fromEntries(Object.entries(equipped).filter(([, id]) => id !== undefined));

/** What it costs, in the words the store uses. */
const shortOf = (price: number, currency: "points" | "coins") =>
  currency === "coins" ? `Need ${price} coins!` : `Need ${price} pts!`;

/** Adds the player's fields to Profile and Me, and the mutations, to the schema being built. */
export function addPlayerSchema(builder: Builder) {
  const CharacterRef = builder.objectRef<Character>("Character").implement({
    description: "How a player's character looks.",
    fields: (t) => ({
      skin: t.exposeString("skin", { description: "Skin tone, as a colour (#rrggbb)." }),
      hair: t.exposeString("hair", { description: "short, long, curly, mohawk, bun or bald." }),
      hairColor: t.exposeString("hairColor"),
      outfit: t.exposeString("outfit", { description: "Outfit colour (#rrggbb)." }),
    }),
  });

  const slotField = (slot: Slot) => ({
    nullable: true as const,
    resolve: (e: EquippedIds) => e[slot] ?? null,
  });
  const EquippedRef = builder.objectRef<EquippedIds>("Equipped").implement({
    description: "The store items a player is wearing: an item id per slot, or null.",
    fields: (t) => ({
      hat: t.string(slotField("hat")),
      shirt: t.string(slotField("shirt")),
      pants: t.string(slotField("pants")),
      shoes: t.string(slotField("shoes")),
      accessory: t.string(slotField("accessory")),
    }),
  });

  const ItemSlot = builder.enumType("ItemSlot", {
    values: {
      HAT: { value: "hat" },
      SHIRT: { value: "shirt" },
      PANTS: { value: "pants" },
      SHOES: { value: "shoes" },
      ACCESSORY: { value: "accessory" },
    } as const,
  });

  const CharacterInput = builder.inputType("CharacterInput", {
    description:
      "A character's look: each colour and style must be one the character screen offers.",
    fields: (t) => ({
      skin: t.string({ required: true }),
      hair: t.string({ required: true }),
      hairColor: t.string({ required: true }),
      outfit: t.string({ required: true }),
    }),
  });

  builder.prismaObjectFields("Profile", (t) => ({
    id: t.exposeID("userId", { description: "The player's id." }),
    character: t.field({
      type: CharacterRef,
      nullable: true,
      description: "Null until they've made their character.",
      resolve: (profile) => parseCharacter(profile.character),
    }),
    equipped: t.field({ type: EquippedRef, resolve: (profile) => parseEquipped(profile.equipped) }),
    favoriteGenres: t.exposeStringList("favoriteGenres"),
    tutorialSeen: t.boolean({
      description: "Whether they've finished or skipped the welcome tutorial.",
      resolve: (profile) => profile.tutorialSeenAt !== null,
    }),
    checkInCount: t.int({
      description: 'Check-ins so far ("shows attended"): levels and trophies come from this.',
      resolve: (profile) => db().checkIn.count({ where: { userId: profile.userId } }),
    }),
  }));

  // "User" is the Me type (the signed-in user's own account).
  builder.prismaObjectFields("User", (t) => ({
    ownedItemIds: t.stringList({
      description: "Ids of the store items they own.",
      select: { ownedItems: { select: { itemId: true }, orderBy: { acquiredAt: "asc" } } },
      resolve: (user) => user.ownedItems.map((owned) => owned.itemId),
    }),
  }));

  builder.mutationFields((t) => ({
    createCharacter: t.prismaField({
      type: "Profile",
      description:
        "Name the player, make their character and pick their favourite genres, once: every new account does this before using the app.",
      args: {
        playerName: t.arg.string({ required: true }),
        character: t.arg({ type: CharacterInput, required: true }),
        favoriteGenres: t.arg.stringList({ required: true }),
      },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        const playerName = parse(playerNameSchema, args.playerName);
        const character = parse(characterSchema, args.character);
        const favoriteGenres = parse(newPlayerGenresSchema, args.favoriteGenres);
        const { count } = await db().profile.updateMany({
          where: { userId, characterCreated: false },
          data: { playerName, character, favoriteGenres, characterCreated: true },
        });
        if (count === 0) {
          const exists = await db().profile.count({ where: { userId } });
          if (!exists) throw notFound("Profile");
          throw badInput("Your character is already made. Change it from your profile.");
        }
        return db().profile.findUniqueOrThrow({ ...query, where: { userId } });
      },
    }),

    finishTutorial: t.prismaField({
      type: "Profile",
      description:
        "Mark the welcome tutorial as seen (finished or skipped), so it doesn't show again.",
      resolve: async (query, _root, _args, ctx) => {
        const userId = requireUserId(ctx);
        const { count } = await db().profile.updateMany({
          where: { userId },
          data: { tutorialSeenAt: new Date() },
        });
        if (count === 0) throw notFound("Profile");
        return db().profile.findUniqueOrThrow({ ...query, where: { userId } });
      },
    }),

    updateCharacter: t.prismaField({
      type: "Profile",
      description: "Change the character's look.",
      args: { character: t.arg({ type: CharacterInput, required: true }) },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        const character = parse(characterSchema, args.character);
        const { count } = await db().profile.updateMany({
          where: { userId, characterCreated: true },
          data: { character, lookChangedAt: new Date() },
        });
        if (count === 0) throw badInput("Make your character first.");
        return db().profile.findUniqueOrThrow({ ...query, where: { userId } });
      },
    }),

    updateProfile: t.prismaField({
      type: "Profile",
      description: "Change the player name and/or favourite genres (whichever is given).",
      args: {
        playerName: t.arg.string(),
        favoriteGenres: t.arg.stringList(),
      },
      resolve: async (query, _root, args, ctx) => {
        const userId = requireUserId(ctx);
        const data: Prisma.ProfileUpdateInput = {};
        if (args.playerName != null) data.playerName = parse(playerNameSchema, args.playerName);
        if (args.favoriteGenres != null) {
          const genres = parse(favoriteGenresSchema, args.favoriteGenres);
          const current = await db().profile.findUnique({
            where: { userId },
            select: { favoriteGenres: true },
          });
          if (!current) throw notFound("Profile");
          data.favoriteGenres = genres;
          // For the "add a genre" quest: only adding one counts, not removing or reordering.
          if (genres.some((genre) => !current.favoriteGenres.includes(genre))) {
            data.genresGrewAt = new Date();
          }
        }
        const updated = await db().profile.updateMany({ where: { userId }, data });
        if (updated.count === 0) throw notFound("Profile");
        return db().profile.findUniqueOrThrow({ ...query, where: { userId } });
      },
    }),

    buyItem: t.prismaField({
      type: "User",
      description:
        "Buy a store item (or claim a free one) and put it on. Fails without enough points or coins, or if it's already theirs.",
      args: { itemId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { itemId }, ctx) => {
        const userId = requireUserId(ctx);
        // Clothes are put on when bought; emotes are just theirs to play.
        const item = storeItem(itemId) ?? storeEmote(itemId);
        if (!item) throw notFound("Item");
        await db().$transaction(async (tx) => {
          const profile = await lockProfile(tx, userId);
          if (!profile) throw notFound("Profile");
          const owned = await tx.ownedItem.count({ where: { userId, itemId } });
          if (owned) throw badInput(`You already have the ${item.name}.`);
          if (item.currency !== "free") {
            const balance = item.currency === "coins" ? profile.coins : profile.points;
            if (balance < item.price) throw badInput(shortOf(item.price, item.currency));
            await tx.profile.update({
              where: { userId },
              data: { [item.currency]: { decrement: item.price } },
            });
            await tx.pointEntry.create({
              data: {
                userId,
                amount: -item.price,
                currency: item.currency === "coins" ? "COINS" : "POINTS",
                reason: "PURCHASE",
                refId: item.id,
              },
            });
          }
          await tx.ownedItem.create({ data: { userId, itemId } });
          if (!("slot" in item)) return;
          await tx.profile.update({
            where: { userId },
            data: {
              equipped: equippedJson({ ...parseEquipped(profile.equipped), [item.slot]: item.id }),
              lookChangedAt: new Date(),
            },
          });
        });
        return db().user.findUniqueOrThrow({ ...query, where: { id: userId } });
      },
    }),

    equipItem: t.prismaField({
      type: "Profile",
      description: "Put on an item they own (replacing whatever was in its slot).",
      args: { itemId: t.arg.id({ required: true }) },
      resolve: async (query, _root, { itemId }, ctx) => {
        const userId = requireUserId(ctx);
        const item = storeItem(itemId);
        if (!item) throw notFound("Item");
        await db().$transaction(async (tx) => {
          const profile = await lockProfile(tx, userId);
          if (!profile) throw notFound("Profile");
          const owned = await tx.ownedItem.count({ where: { userId, itemId } });
          if (!owned) throw badInput(`Get the ${item.name} in the store first.`);
          await tx.profile.update({
            where: { userId },
            data: {
              equipped: equippedJson({ ...parseEquipped(profile.equipped), [item.slot]: item.id }),
              lookChangedAt: new Date(),
            },
          });
        });
        return db().profile.findUniqueOrThrow({ ...query, where: { userId } });
      },
    }),

    unequipItem: t.prismaField({
      type: "Profile",
      description: "Take off whatever is in a slot.",
      args: { slot: t.arg({ type: ItemSlot, required: true }) },
      resolve: async (query, _root, { slot }, ctx) => {
        const userId = requireUserId(ctx);
        await db().$transaction(async (tx) => {
          const profile = await lockProfile(tx, userId);
          if (!profile) throw notFound("Profile");
          const equipped = parseEquipped(profile.equipped);
          delete equipped[slot];
          await tx.profile.update({
            where: { userId },
            data: { equipped: equippedJson(equipped), lookChangedAt: new Date() },
          });
        });
        return db().profile.findUniqueOrThrow({ ...query, where: { userId } });
      },
    }),
  }));

  return { CharacterRef, EquippedRef };
}
