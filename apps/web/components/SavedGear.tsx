"use client";
import { useEffect, useState } from "react";
import { ActionForm } from "./ActionForm";
import { api, money, problem, type Product } from "./client";
export function gearLink(p: Pick<Product, "product_code" | "sku">) {
  return (
    "/?" + new URLSearchParams({ product: p.product_code, variant: p.sku })
  );
}
export function SaveVariant({ product }: { product: Product }) {
  return (
    <ActionForm
      label="Save to wishlist"
      action={async (f) => {
        await api("/shop/wishlist", {
          sku: product.sku,
          action: f.has("alert") ? "subscribe" : "save",
        });
        return "Saved to your account wishlist.";
      }}
    >
      {product.available === 0 && (
        <label>
          <span>
            <input name="alert" type="checkbox" /> Email me when this variant
            returns
          </span>
        </label>
      )}
    </ActionForm>
  );
}
type Wish = Product & { alert: boolean };
export function Wishlist() {
  const [list, setList] = useState<{
    key: string | null;
    items: Wish[];
  } | null>(null);
  const [error, setError] = useState("");
  const load = async () => setList(await api("/shop/wishlist"));
  useEffect(() => {
    void load().catch((e) => setError(problem(e)));
  }, []);
  return (
    <details>
      <summary>Wishlist{list ? " (" + list.items.length + ")" : ""}</summary>
      {error && <p role="alert">{error}</p>}
      {list && (
        <>
          {!list.items.length && <p>Save a variant from its product page.</p>}
          {list.items.map((p) => (
            <div key={p.sku} className="order">
              <a href={gearLink(p)}>
                {p.name} · {p.specs.split(" · ")[0]}
              </a>
              <p>
                {money(p.cents)} · {p.available} available
              </p>
              {(p.alert || !p.available) && (
                <ActionForm
                  label={
                    p.alert ? "Cancel restock alert" : "Email me when restocked"
                  }
                  action={async () => {
                    await api("/shop/wishlist", {
                      sku: p.sku,
                      action: p.alert ? "unsubscribe" : "subscribe",
                    });
                    await load();
                  }}
                />
              )}
              <ActionForm
                label="Remove from wishlist"
                action={async () => {
                  await api("/shop/wishlist", { sku: p.sku, action: "remove" });
                  await load();
                }}
              />
            </div>
          ))}
          <ActionForm
            label={list.key ? "Turn off sharing" : "Create read-only link"}
            action={async () => {
              await api("/shop/wishlist/sharing", { enabled: !list.key });
              await load();
            }}
          />
          {list.key && (
            <label>
              Read-only wishlist link
              <input
                readOnly
                onFocus={(e) => e.target.select()}
                value={location.origin + "/wishlist/" + list.key}
              />
            </label>
          )}
        </>
      )}
    </details>
  );
}
type Kit = {
  code: string;
  name: string;
  cents: number;
  available: boolean;
  items: { name: string; sku: string; quantity: number; specs: string }[];
};
export function GearBundles({
  version,
  refresh,
}: {
  version: number;
  refresh: () => Promise<void>;
}) {
  const [kits, setKits] = useState<Kit[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    void api<Kit[]>("/shop/bundles")
      .then(setKits)
      .catch((e) => setError(problem(e)));
  }, [version]);
  return (
    <details className="gear-kits">
      <summary>Shop gear bundles</summary>
      {error && <p role="alert">{error}</p>}
      {kits.map((k) => (
        <section key={k.code}>
          <h3>
            {k.name} · {money(k.cents)}
          </h3>
          <ul>
            {k.items.map((i) => (
              <li key={i.sku}>
                {i.quantity} × {i.name} · {i.specs.split(" · ")[0]}
              </li>
            ))}
          </ul>
          {k.available ? (
            <ActionForm
              label={"Add " + k.name + " to bag"}
              action={async () => {
                try {
                  await api("/shop/bundles/" + k.code + "/add", { version });
                } finally {
                  await refresh();
                }
                return "Kit added to your bag.";
              }}
            />
          ) : (
            <p>Kit currently unavailable.</p>
          )}
        </section>
      ))}
    </details>
  );
}
