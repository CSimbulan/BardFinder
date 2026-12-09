import { redirect } from "next/navigation";

/** The old app's address for the map, which now lives at /. */
export default function MapPage() {
  redirect("/");
}
