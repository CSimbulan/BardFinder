import { redirect } from "next/navigation";
import { UserApolloProvider } from "@/client/apollo/provider";
import { CharacterWizard } from "@/client/player/CharacterWizard";
import { requireUser } from "@/server/auth/session";

/** New accounts name their bard and make their character here before anything else. */
export default async function CharacterPage() {
  const user = await requireUser("/character");
  if (user.characterCreated) redirect("/");
  return (
    <UserApolloProvider userId={user.id}>
      <CharacterWizard />
    </UserApolloProvider>
  );
}
