import { redirect } from "next/navigation";

/** The Bag lives in My Bard now. */
export default function EditCharacterPage() {
  redirect("/profile?tab=bag");
}
