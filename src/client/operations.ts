// Every GraphQL operation the browser sends. After changing one (or the schema), run
// `npm run codegen` to regenerate the types in src/gql.
import { graphql } from "@/gql";

export const ME_QUERY = graphql(`
  query Me {
    me {
      id
      email
      username
      emailVerified
      isAdmin
      profile {
        playerName
        friendCode
        level
        points
        coins
      }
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
