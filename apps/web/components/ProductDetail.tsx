"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ShoppingBag, MapPin, Clock3 } from "lucide-react";
import { CatalogPhoto } from "./CatalogPhoto";
import { SaveVariant } from "./SavedGear";
import { ConversationTools } from "./ConversationTools";
import { FitGuide, ProductReviews } from "./ProductTools";
import { money, preorder, gearLink, type Product } from "./client";
export function ProductPrice({ p }: { p: Product }) {
  return (
    <span className="selling-price">
      <strong>{money(p.cents)}</strong>
      {!!p.sale_percent && (
        <>
          <del aria-label="Regular price">{money(p.regular_cents!)}</del>
          <small>
            {p.sale_kind === "flash" ? "Flash · " : ""}
            {p.sale_percent}% off
          </small>
        </>
      )}
    </span>
  );
}
function FlashClock({ end }: { end: string }) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((Date.parse(end) - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [end]);
  return (
    <p className="flash-clock">
      <Clock3 size={16} />
      {seconds === null
        ? "Limited-time offer"
        : seconds === 0
          ? "Offer ended"
          : "Flash sale ends in " +
            Math.floor(seconds / 3600) +
            "h " +
            Math.floor((seconds % 3600) / 60) +
            "m " +
            (seconds % 60) +
            "s"}
    </p>
  );
}
type Props = {
  product: Product;
  variants: Product[];
  choose: (p: Product) => void;
  ready: boolean;
  add: () => void;
  openBag: () => void;
  compare: ReactNode;
  compareActions: ReactNode;
};
export function ProductDetail({
  product: p,
  variants,
  choose,
  ready,
  add,
  openBag,
  compare,
  compareActions,
}: Props) {
  const specs = p.specs.split(" · ");
  return (
    <main className="product-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/#catalog">
          <ArrowLeft size={15} /> Shop gear
        </a>
        <span>/</span>
        <a href={"/category/" + encodeURIComponent(p.category)}>{p.category}</a>
        <span>/</span>
        <span>{p.name}</span>
      </nav>
      <div className="product-spread">
        <CatalogPhoto key={p.sku} product={p} />
        <section className="purchase-panel">
          <p className="product-kicker">{p.category}</p>
          <h1>{p.name}</h1>
          <p className="product-material">{specs.slice(1).join(" · ")}</p>
          <ProductPrice p={p} />
          {p.sale_kind === "flash" && p.sale_end && (
            <FlashClock end={p.sale_end} />
          )}
          <fieldset className="variant-picks">
            <legend>Choose a variant</legend>
            {variants.map((v) => (
              <a
                key={v.sku}
                href={gearLink(v)}
                aria-current={v.sku === p.sku ? "true" : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  choose(v);
                }}
              >
                <strong>{v.specs.split(" · ")[0]}</strong>
                <span>{v.color}</span>
              </a>
            ))}
          </fieldset>
          {preorder(p) && (
            <p>Expected release {p.release_date?.slice(0, 10)}</p>
          )}
          <div className="product-buy">
            <button
              className="primary"
              disabled={!ready || !p.available}
              onClick={add}
            >
              <ShoppingBag size={17} />
              {!p.available
                ? "Out of stock"
                : preorder(p)
                  ? "Preorder this variant"
                  : "Add to bag"}
            </button>
            <button onClick={openBag} disabled={!ready}>
              View bag
            </button>
          </div>
          <div className="product-secondary">
            <SaveVariant key={p.sku} product={p} />
            {compare}
          </div>
          {compareActions && (
            <div className="compare-actions">{compareActions}</div>
          )}
          <div className="store-stock">
            <h2>
              <MapPin size={16} /> Store availability
            </h2>
            <dl>
              <div>
                <dt>Downtown</dt>
                <dd>{p.available - p.trailhead} available</dd>
              </div>
              <div>
                <dt>Trailhead</dt>
                <dd>{p.trailhead} available</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
      <div className="product-info">
        <section className="product-facts">
          <h2>Product details</h2>
          <dl>
            <div>
              <dt>Color</dt>
              <dd>{p.color}</dd>
            </div>
            <div>
              <dt>Variant</dt>
              <dd>{specs[0]}</dd>
            </div>
            <div>
              <dt>Item code</dt>
              <dd>{p.sku}</dd>
            </div>
          </dl>
          <FitGuide items={variants} />
          <ConversationTools key={p.sku} sku={p.sku} />
        </section>
        <ProductReviews key={p.product_code} code={p.product_code} />
      </div>
    </main>
  );
}
