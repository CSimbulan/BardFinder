/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    level\n    points\n    coins\n    checkInCount\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n      vibe\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n": typeof types.ProfileFieldsFragmentDoc,
    "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": typeof types.MeDocument,
    "\n  mutation CreateCharacter($playerName: String!, $character: CharacterInput!) {\n    createCharacter(playerName: $playerName, character: $character) {\n      ...ProfileFields\n    }\n  }\n": typeof types.CreateCharacterDocument,
    "\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n": typeof types.UpdateCharacterDocument,
    "\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n": typeof types.UpdateProfileDocument,
    "\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": typeof types.BuyItemDocument,
    "\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n": typeof types.EquipItemDocument,
    "\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n": typeof types.UnequipItemDocument,
    "\n  query EventsToday {\n    eventsToday {\n      id\n      venueId\n      artistName\n      startsAt\n      genres\n    }\n  }\n": typeof types.EventsTodayDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n    }\n  }\n": typeof types.VenueDocument,
};
const documents: Documents = {
    "\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    level\n    points\n    coins\n    checkInCount\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n      vibe\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n": types.ProfileFieldsFragmentDoc,
    "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": types.MeDocument,
    "\n  mutation CreateCharacter($playerName: String!, $character: CharacterInput!) {\n    createCharacter(playerName: $playerName, character: $character) {\n      ...ProfileFields\n    }\n  }\n": types.CreateCharacterDocument,
    "\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n": types.UpdateCharacterDocument,
    "\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n": types.UpdateProfileDocument,
    "\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": types.BuyItemDocument,
    "\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n": types.EquipItemDocument,
    "\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n": types.UnequipItemDocument,
    "\n  query EventsToday {\n    eventsToday {\n      id\n      venueId\n      artistName\n      startsAt\n      genres\n    }\n  }\n": types.EventsTodayDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n    }\n  }\n": types.VenueDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    level\n    points\n    coins\n    checkInCount\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n      vibe\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n"): (typeof documents)["\n  fragment ProfileFields on Profile {\n    id\n    playerName\n    friendCode\n    characterCreated\n    level\n    points\n    coins\n    checkInCount\n    favoriteGenres\n    character {\n      skin\n      hair\n      hairColor\n      outfit\n      vibe\n    }\n    equipped {\n      hat\n      shirt\n      pants\n      shoes\n      accessory\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCharacter($playerName: String!, $character: CharacterInput!) {\n    createCharacter(playerName: $playerName, character: $character) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation CreateCharacter($playerName: String!, $character: CharacterInput!) {\n    createCharacter(playerName: $playerName, character: $character) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateCharacter($character: CharacterInput!) {\n    updateCharacter(character: $character) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {\n    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation BuyItem($itemId: ID!) {\n    buyItem(itemId: $itemId) {\n      id\n      ownedItemIds\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation EquipItem($itemId: ID!) {\n    equipItem(itemId: $itemId) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n"): (typeof documents)["\n  mutation UnequipItem($slot: ItemSlot!) {\n    unequipItem(slot: $slot) {\n      ...ProfileFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventsToday {\n    eventsToday {\n      id\n      venueId\n      artistName\n      startsAt\n      genres\n    }\n  }\n"): (typeof documents)["\n  query EventsToday {\n    eventsToday {\n      id\n      venueId\n      artistName\n      startsAt\n      genres\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n    }\n  }\n"): (typeof documents)["\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;