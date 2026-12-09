import type { ReactNode } from "react";
import { UserApolloProvider } from "@/client/apollo/provider";
import { AppShell } from "@/client/components/AppShell";
import type { SignedInUser } from "@/server/auth/session";

/** A signed-in page inside the app's frame: the bottom nav and the More drawer. */
export function AppFrame({ user, children }: { user: SignedInUser; children: ReactNode }) {
  return (
    <UserApolloProvider userId={user.id}>
      <AppShell>{children}</AppShell>
    </UserApolloProvider>
  );
}
