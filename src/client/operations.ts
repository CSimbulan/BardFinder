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
