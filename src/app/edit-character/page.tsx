import { redirect } from "next/navigation";

/** The Bag has its own page now. */
export default function EditCharacterPage() {
  redirect("/bag");
}
