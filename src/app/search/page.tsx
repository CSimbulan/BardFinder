import { SearchScreen } from "@/client/search/SearchScreen";
import { requirePlayer } from "@/server/auth/session";
import { AppFrame } from "../app-frame";

/** Search venues, upcoming shows and artists. */
export default async function SearchPage() {
  const user = await requirePlayer("/search");
  return (
    <AppFrame user={user}>
      <SearchScreen />
    </AppFrame>
  );
}
