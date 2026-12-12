import { redirect } from "next/navigation";

/** My shows live on the Shows page now, behind its All / My shows slider. */
export default function MyEventsPage() {
  redirect("/discover?view=mine");
}
