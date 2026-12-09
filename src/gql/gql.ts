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
    "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      profile {\n        playerName\n        friendCode\n        level\n        points\n        coins\n      }\n    }\n  }\n": typeof types.MeDocument,
    "\n  query EventsToday {\n    eventsToday {\n      id\n      venueId\n      artistName\n      startsAt\n      genres\n    }\n  }\n": typeof types.EventsTodayDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n    }\n  }\n": typeof types.VenueDocument,
};
const documents: Documents = {
    "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      profile {\n        playerName\n        friendCode\n        level\n        points\n        coins\n      }\n    }\n  }\n": types.MeDocument,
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
export function graphql(source: "\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      profile {\n        playerName\n        friendCode\n        level\n        points\n        coins\n      }\n    }\n  }\n"): (typeof documents)["\n  query Me {\n    me {\n      id\n      email\n      username\n      emailVerified\n      isAdmin\n      profile {\n        playerName\n        friendCode\n        level\n        points\n        coins\n      }\n    }\n  }\n"];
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