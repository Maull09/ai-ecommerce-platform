import Store from "../../page";
import { notFound } from "next/navigation";
export default async function CategoryPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const res = await fetch("http://127.0.0.1:3101/shop/categories", {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Catalog unavailable.");
  if (!((await res.json()) as string[]).includes(name)) notFound();
  return <Store />;
}
