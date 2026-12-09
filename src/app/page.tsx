import { Onboarding } from "@/client/components/Onboarding";
import { Home } from "@/client/components/Home";
import { UserApolloProvider } from "@/client/apollo/provider";
import { currentUser } from "@/server/auth/session";

/** Signed out: the onboarding screen. Signed in: the app (the map arrives in the next milestone). */
export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await currentUser();
  if (!user) return <Onboarding />;
  const { saved } = await searchParams;
  return (
    <UserApolloProvider userId={user.id}>
      <Home email={user.email} verified={user.verified} passwordSaved={saved === "password"} />
    </UserApolloProvider>
  );
}
