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
    "\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    isMine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n": typeof types.EventFieldsFragmentDoc,
    "\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n": typeof types.EventsTodayDocument,
    "\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n": typeof types.UpcomingEventsDocument,
    "\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n": typeof types.EventsBetweenDocument,
    "\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n": typeof types.MyEventsDocument,
    "\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n": typeof types.ArtistEventsDocument,
    "\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n    }\n  }\n": typeof types.EventDocument,
    "\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n": typeof types.SetRsvpDocument,
    "\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n": typeof types.CreateEventDocument,
    "\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n    }\n  }\n": typeof types.UpdateEventDocument,
    "\n  mutation CancelEvent($id: ID!) {\n    cancelEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.CancelEventDocument,
    "\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.HideEventDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n": typeof types.VenueDocument,
    "\n  fragment DailyQuestFields on DailyQuest {\n    id\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n": typeof types.DailyQuestFieldsFragmentDoc,
    "\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": typeof types.CheckInRewardFieldsFragmentDoc,
    "\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n": typeof types.CheckInWithCodeDocument,
    "\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n": typeof types.CheckInByLocationDocument,
    "\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n": typeof types.CheckedInTodayDocument,
    "\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n": typeof types.DailyQuestsDocument,
    "\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n": typeof types.ClaimQuestDocument,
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
    "\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    isMine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n": types.EventFieldsFragmentDoc,
    "\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n": types.EventsTodayDocument,
    "\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n": types.UpcomingEventsDocument,
    "\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n": types.EventsBetweenDocument,
    "\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n": types.MyEventsDocument,
    "\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n": types.ArtistEventsDocument,
    "\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n    }\n  }\n": types.EventDocument,
    "\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n": types.SetRsvpDocument,
    "\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n": types.CreateEventDocument,
    "\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n    }\n  }\n": types.UpdateEventDocument,
    "\n  mutation CancelEvent($id: ID!) {\n    cancelEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.CancelEventDocument,
    "\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n": types.HideEventDocument,
    "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n": types.VenueDocument,
    "\n  fragment DailyQuestFields on DailyQuest {\n    id\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n": types.DailyQuestFieldsFragmentDoc,
    "\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n": types.CheckInRewardFieldsFragmentDoc,
    "\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n": types.CheckInWithCodeDocument,
    "\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n": types.CheckInByLocationDocument,
    "\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n": types.CheckedInTodayDocument,
    "\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n": types.DailyQuestsDocument,
    "\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n": types.ClaimQuestDocument,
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
export function graphql(source: "\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    isMine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n"): (typeof documents)["\n  fragment EventFields on Event {\n    id\n    venueId\n    title\n    artistName\n    startsAt\n    doorsAt\n    endsAt\n    genres\n    priceMinCents\n    priceMaxCents\n    ticketUrl\n    isFeatured\n    status\n    source\n    isGoing\n    goingCount\n    isMine\n    links {\n      spotify\n      appleMusic\n      bandcamp\n      soundcloud\n      instagram\n      website\n    }\n    venue {\n      id\n      name\n      address\n      website\n      latitude\n      longitude\n      venueType\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query EventsToday {\n    eventsToday {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query UpcomingEvents {\n    upcomingEvents {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query EventsBetween($from: String!, $to: String!) {\n    eventsBetween(from: $from, to: $to) {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query MyEvents {\n    myRsvpEvents {\n      ...EventFields\n    }\n    myCreatedEvents {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n"): (typeof documents)["\n  query ArtistEvents($name: String!) {\n    artistEvents(name: $name) {\n      ...EventFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n    }\n  }\n"): (typeof documents)["\n  query Event($id: ID!) {\n    event(id: $id) {\n      ...EventFields\n      description\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n"): (typeof documents)["\n  mutation SetRsvp($eventId: ID!, $going: Boolean!) {\n    setRsvp(eventId: $eventId, going: $going) {\n      id\n      isGoing\n      goingCount\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n"): (typeof documents)["\n  mutation CreateEvent($input: EventInput!) {\n    createEvent(input: $input) {\n      ...EventFields\n      description\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateEvent($id: ID!, $input: EventInput!) {\n    updateEvent(id: $id, input: $input) {\n      ...EventFields\n      description\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelEvent($id: ID!) {\n    cancelEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation CancelEvent($id: ID!) {\n    cancelEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation HideEvent($id: ID!) {\n    hideEvent(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Venue($id: ID!) {\n    venue(id: $id) {\n      id\n      name\n      latitude\n      longitude\n      venueType\n      address\n      phone\n      website\n      instagram\n      hours\n      isSupporter\n      specialOffers\n      points\n      fromOpenStreetMap\n      myCheckIns\n      upcomingEvents {\n        ...EventFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment DailyQuestFields on DailyQuest {\n    id\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n"): (typeof documents)["\n  fragment DailyQuestFields on DailyQuest {\n    id\n    icon\n    title\n    description\n    xp\n    goal\n    progress\n    completed\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment CheckInRewardFields on CheckInReward {\n    venueId\n    venueName\n    method\n    points\n    previousPoints\n    checkInCount\n    previousLevel\n    level\n    coinsEarned\n    me {\n      id\n      venuesCheckedInToday\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        ...ProfileFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n"): (typeof documents)["\n  mutation CheckInWithCode($code: String!) {\n    checkInWithCode(code: $code) {\n      ...CheckInRewardFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n"): (typeof documents)["\n  mutation CheckInByLocation($venueId: ID!, $location: LocationInput!) {\n    checkInByLocation(venueId: $venueId, location: $location) {\n      ...CheckInRewardFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n"): (typeof documents)["\n  query CheckedInToday {\n    me {\n      id\n      venuesCheckedInToday\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n"): (typeof documents)["\n  query DailyQuests {\n    me {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n        weekStreak\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ClaimQuest($questId: ID!) {\n    claimQuest(questId: $questId) {\n      id\n      dailyQuests {\n        ...DailyQuestFields\n      }\n      profile {\n        id\n        points\n      }\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;