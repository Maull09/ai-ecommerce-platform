import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { gearLink, preorder, type Product } from "./client";
import { ProductPrice } from "./ProductDetail";

export function ProductCard({
  product: p,
  children,
  comparison,
}: {
  product: Product;
  children?: ReactNode;
  comparison?: ReactNode;
}) {
  return (
    <article>
      <a className="photo" href={gearLink(p)}>
        <img loading="lazy" src={p.image} alt={p.name + " in " + p.color} />
      </a>
      <div className="card-caption">
        <div className="producttitle">
          <a href={gearLink(p)}>{p.name}</a>
          <ProductPrice p={p} />
          <small className="product-metrics">
            <Star
              size={14}
              aria-hidden="true"
              fill={p.review_count ? "currentColor" : "none"}
            />
            {p.review_count ? (
              <span
                aria-label={
                  p.rating_average +
                  " out of 5 from " +
                  p.review_count +
                  " ratings"
                }
              >
                {p.rating_average?.toFixed(1)} ({p.review_count})
              </span>
            ) : (
              "No ratings"
            )}
            <span aria-hidden="true">·</span> {p.sold_count ?? 0} sold
          </small>
          {!p.available ? (
            <small>Out of stock</small>
          ) : (
            preorder(p) && <small>Preorder</small>
          )}
        </div>
        {children}
      </div>
      {comparison}
    </article>
  );
}
