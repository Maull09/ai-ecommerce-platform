import { Package } from "lucide-react";
import { gearLink, money, type Product, type Line } from "./client";
import type { ReactNode } from "react";

function GearPhoto({ image }: { image?: string }) {
  return image ? (
    <img className="gear-thumb" src={image} alt="" loading="lazy" />
  ) : (
    <span className="gear-thumb">
      <Package aria-hidden="true" />
    </span>
  );
}

export function SavedItem({
  product: p,
  children,
}: {
  product: Product;
  children?: ReactNode;
}) {
  return (
    <article className="saved-item">
      <a href={gearLink(p)} className="gear-line">
        <GearPhoto image={p.image} />
        <span>
          <small>{p.category}</small>
          <strong>{p.name}</strong>
          <span>
            {[p.color, p.specs?.split(" · ")[0]].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="gear-price">
          <b>{money(p.cents)}</b>
          <small>
            {p.available ? p.available + " available" : "Out of stock"}
          </small>
        </span>
      </a>
      {children && <div className="record-actions">{children}</div>}
    </article>
  );
}

export function OrderLines({
  items,
  showSku = false,
}: {
  items: Line[];
  showSku?: boolean;
}) {
  return (
    <ul className="dashboard-lines">
      {items.map((i) => (
        <li key={i.sku} className="gear-line">
          <GearPhoto image={i.image} />
          <span>
            <strong>{i.name}</strong>
            <small>
              {[i.color, i.specs?.split(" · ")[0]].filter(Boolean).join(" · ")}
            </small>
            {showSku && <small>{i.sku}</small>}
          </span>
          <span className="gear-price">
            <b>Qty {i.quantity}</b>
            {typeof i.cents === "number" && (
              <small>{money(i.cents)} each</small>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
