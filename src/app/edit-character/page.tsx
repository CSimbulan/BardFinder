import { UserApolloProvider } from "@/client/apollo/provider";
import { EditCharacterScreen } from "@/client/player/EditCharacterScreen";
import { requirePlayer } from "@/server/auth/session";

/** Full screen, without the bottom nav, as in the old app. */
export default async function EditCharacterPage() {
  const user = await requirePlayer("/edit-character");
  return (
    <UserApolloProvider userId={user.id}>
      <EditCharacterScreen />
    </UserApolloProvider>
  );
}
