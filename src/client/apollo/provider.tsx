"use client";

import { ApolloProvider } from "@apollo/client/react";
import type { ReactNode } from "react";
import { getApolloClient } from "./client";

/** Apollo for the signed-in user `userId` (each user gets their own cache). */
export function UserApolloProvider({ userId, children }: { userId: string; children: ReactNode }) {
  return <ApolloProvider client={getApolloClient(userId)}>{children}</ApolloProvider>;
}
