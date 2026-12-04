import { useEffect, useState } from "react";
import { api, problem, type Product } from "./client";
import { ProductCard } from "./ProductCard";

import { FlashClock } from "./ProductDetail";
type Picks = { deals: Product[]; popular: Product[] };
export function FeaturedGear({ revision }: { revision: number }) {
  const [picks, setPicks] = useState<Picks | null>(null);
  const [error, setError] = useState("");
  const [expiry, setExpiry] = useState(0);
  useEffect(() => {
    let live = true;
    api<Picks>("/shop/featured")
      .then((rows) => {
        if (live) {
          setPicks(rows);
          setError("");
        }
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, [revision, expiry]);
  useEffect(() => {
    const ends = [...(picks?.deals ?? []), ...(picks?.popular ?? [])]
      .flatMap((p) => (p.sale_end ? [Date.parse(p.sale_end)] : []))
      .filter((end) => end > Date.now());
    if (!ends.length) return;
    const timer = setTimeout(
      () => setExpiry((n) => n + 1),
      Math.min(60000, Math.min(...ends) - Date.now() + 50),
    );
    return () => clearTimeout(timer);
  }, [picks]);
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {(["deals", "popular"] as const).map((key) => (
        <section key={key} id={key} className={"collection collection-" + key}>
          {key === "deals" ? (
            <h2>Flash sales &amp; discounts</h2>
          ) : (
            <h2>Popular gear</h2>
          )}
          {!picks ? (
            !error && <p>Loading gear…</p>
          ) : picks[key].length ? (
            <div className="featured-grid">
              {picks[key].map((p) => (
                <div key={p.sku}>
                  <ProductCard product={p} />
                  {key === "deals" && p.sale_kind === "flash" && p.sale_end && (
                    <FlashClock end={p.sale_end} />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p>
              {key === "deals"
                ? "No active offers right now."
                : "Bestsellers appear after the first paid order."}
            </p>
          )}
        </section>
      ))}
    </>
  );
}
