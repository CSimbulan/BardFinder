import { UserApolloProvider } from "@/client/apollo/provider";
import { PosterScreen } from "@/client/events/PosterScreen";
import { requirePlayer } from "@/server/auth/session";

/** A printable poster: no app frame, so nothing but the poster prints. */
export default async function PosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePlayer(`/event/${id}/poster`);
  return (
    <UserApolloProvider userId={user.id}>
      <PosterScreen id={id} />
    </UserApolloProvider>
  );
}
