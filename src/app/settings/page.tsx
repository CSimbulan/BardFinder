import { SettingsScreen } from "@/client/player/SettingsScreen";
import { requirePlayer } from "@/server/auth/session";
import { contactEmail } from "@/server/env";
import { AppFrame } from "../app-frame";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await requirePlayer("/settings");
  const { saved } = await searchParams;
  return (
    <AppFrame user={user}>
      <SettingsScreen contactEmail={contactEmail()} passwordSaved={saved === "password"} />
    </AppFrame>
  );
}
