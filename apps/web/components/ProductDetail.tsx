"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ShoppingBag, Clock3 } from "lucide-react";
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
  buy: () => void;
  compare: ReactNode;
  compareActions: ReactNode;
};
export function ProductDetail({
  product: p,
  variants,
  choose,
  ready,
  add,
  buy,
  compare,
  compareActions,
}: Props) {
  const specs = p.specs.split(" · ");
  const singleColor = variants.every((v) => v.color === p.color);
  return (
    <main className="product-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/#catalog">
          <ArrowLeft size={15} /> Shop gear
        </a>
        <span>/</span>
        <a href={"/category/" + encodeURIComponent(p.category)}>{p.category}</a>
      </nav>
      <div className="product-spread">
        <CatalogPhoto key={p.sku} product={p} />
        <section className="purchase-panel">
          <h1>{p.name}</h1>
          <ProductPrice p={p} />
          {p.sale_kind === "flash" && p.sale_end && (
            <FlashClock end={p.sale_end} />
          )}
          <fieldset className="variant-picks">
            <legend>{singleColor ? p.color : "Choose a variant"}</legend>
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
                {!singleColor && <span>{v.color}</span>}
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
            {p.available > 0 && (
              <button disabled={!ready} onClick={buy}>
                Buy now
              </button>
            )}
          </div>
          <div className="product-secondary">
            <SaveVariant key={p.sku} product={p} />
            {compare}
          </div>
          {compareActions && (
            <div className="compare-actions">{compareActions}</div>
          )}
          <div className="purchase-stock">
            <details className="gear-section store-stock">
              <summary>
                Store availability <small>{p.available} available</small>
              </summary>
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
            </details>
          </div>
        </section>
      </div>
      <div className="detail-sections">
        {p.description && (
          <section className="detail-block">
            <h2>Description</h2>
            <p>{p.description}</p>
          </section>
        )}
        <section className="detail-block">
          <h2>Specifications</h2>
          <dl className="spec-list">
            <div>
              <dt>Variant</dt>
              <dd>{specs[0]}</dd>
            </div>
            <div>
              <dt>Color</dt>
              <dd>{p.color}</dd>
            </div>
            {specs.length > 1 && (
              <div>
                <dt>Features</dt>
                <dd>{specs.slice(1).join(" · ")}</dd>
              </div>
            )}
            <div>
              <dt>Item code</dt>
              <dd>{p.sku}</dd>
            </div>
          </dl>
        </section>
        <section className="detail-block product-info">
          <FitGuide items={variants} />
        </section>
        <section className="detail-block product-info">
          <ConversationTools key={p.sku} sku={p.sku} />
        </section>
        <ProductReviews key={p.product_code} code={p.product_code} />
      </div>
    </main>
  );
}
