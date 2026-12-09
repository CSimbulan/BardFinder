// Every GraphQL operation the browser sends. After changing one (or the schema), run
// `npm run codegen` to regenerate the types in src/gql.
import { graphql } from "@/gql";

/** Everything the app shows about the player. Mutations return it too, so pages update. */
export const PROFILE_FIELDS = graphql(`
  fragment ProfileFields on Profile {
    id
    playerName
    friendCode
    characterCreated
    level
    points
    coins
    checkInCount
    favoriteGenres
    character {
      skin
      hair
      hairColor
      outfit
      vibe
    }
    equipped {
      hat
      shirt
      pants
      shoes
      accessory
    }
  }
`);

export const ME_QUERY = graphql(`
  query Me {
    me {
      id
      email
      username
      emailVerified
      isAdmin
      ownedItemIds
      profile {
        ...ProfileFields
      }
    }
  }
`);

export const CREATE_CHARACTER = graphql(`
  mutation CreateCharacter($playerName: String!, $character: CharacterInput!) {
    createCharacter(playerName: $playerName, character: $character) {
      ...ProfileFields
    }
  }
`);

export const UPDATE_CHARACTER = graphql(`
  mutation UpdateCharacter($character: CharacterInput!) {
    updateCharacter(character: $character) {
      ...ProfileFields
    }
  }
`);

export const UPDATE_PROFILE = graphql(`
  mutation UpdateProfile($playerName: String, $favoriteGenres: [String!]) {
    updateProfile(playerName: $playerName, favoriteGenres: $favoriteGenres) {
      ...ProfileFields
    }
  }
`);

/** Buying changes what they own, their balance and what they wear: it returns all of it. */
export const BUY_ITEM = graphql(`
  mutation BuyItem($itemId: ID!) {
    buyItem(itemId: $itemId) {
      id
      ownedItemIds
      profile {
        ...ProfileFields
      }
    }
  }
`);

export const EQUIP_ITEM = graphql(`
  mutation EquipItem($itemId: ID!) {
    equipItem(itemId: $itemId) {
      ...ProfileFields
    }
  }
`);

export const UNEQUIP_ITEM = graphql(`
  mutation UnequipItem($slot: ItemSlot!) {
    unequipItem(slot: $slot) {
      ...ProfileFields
    }
  }
`);

/** Today's shows: the map makes their venues' pins dance. */
export const EVENTS_TODAY_QUERY = graphql(`
  query EventsToday {
    eventsToday {
      id
      venueId
      artistName
      startsAt
      genres
    }
  }
`);

/** One venue's details, for the map's bottom sheet and the venue page. */
export const VENUE_QUERY = graphql(`
  query Venue($id: ID!) {
    venue(id: $id) {
      id
      name
      latitude
      longitude
      venueType
      address
      phone
      website
      instagram
      hours
      isSupporter
      specialOffers
      points
      fromOpenStreetMap
    }
  }
`);
