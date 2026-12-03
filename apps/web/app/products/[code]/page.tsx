import { notFound } from "next/navigation";
import Store from "../../../components/Storefront";
import type { Product } from "../../../components/client";
import { cache } from "react";
type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ variant?: string }>;
};
const product = cache(async (code: string) => {
  const res = await fetch(
    "http://127.0.0.1:3101/shop/product/" + encodeURIComponent(code),
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error("Catalog unavailable.");
  const rows: Product[] = await res.json();
  if (!rows.length) notFound();
  return rows;
});
export async function generateMetadata({ params }: Props) {
  const [p] = await product((await params).code);
  return { title: p.name + " | Fieldwork Supply", description: p.specs };
}
export default async function ProductPage({ params, searchParams }: Props) {
  const variants = await product((await params).code);
  const sku = (await searchParams).variant ?? variants[0].sku;
  if (!variants.some((v) => v.sku === sku)) notFound();
  return <Store initialProduct={{ variants, sku }} />;
}
