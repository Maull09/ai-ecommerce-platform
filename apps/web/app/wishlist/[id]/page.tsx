import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { money, gearLink, type Product } from "../../../components/client";
export default async function SharedWishlist({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const res = await fetch(
    "http://127.0.0.1:3101/shop/shared-list/" + encodeURIComponent(id),
    { cache: "no-store" },
  );
  if (res.status === 404 || res.status === 400) notFound();
  if (!res.ok) throw new Error("Could not load this wishlist.");
  const items: Product[] = await res.json();
  return (
    <main className="staff">
      <a href="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Fieldwork Supply
      </a>
      <h1>Shared wishlist</h1>
      {!items.length && <p>No gear saved yet.</p>}
      {items.map((p) => (
        <p key={p.sku}>
          <a href={gearLink(p)}>
            {p.name} · {p.specs}
          </a>{" "}
          · {money(p.cents)}
        </p>
      ))}
    </main>
  );
}
