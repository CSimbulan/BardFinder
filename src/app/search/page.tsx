import { redirect } from "next/navigation";

/** Search lives on the Shows page now; old links land there with the box ready. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  redirect(q ? `/discover?focus=1&q=${encodeURIComponent(q)}` : "/discover?focus=1");
}
