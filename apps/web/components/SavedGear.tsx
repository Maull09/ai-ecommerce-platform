"use client";
import { useEffect, useState } from "react";
import { ActionForm } from "./ActionForm";
import { api, money, problem, gearLink, type Product } from "./client";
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
  regular_cents: number;
  available: boolean;
  items: {
    name: string;
    sku: string;
    product_code: string;
    image: string;
    quantity: number;
    specs: string;
  }[];
};
export function GearBundles({
  version,
  refresh,
  revision,
}: {
  version: number;
  refresh: () => Promise<void>;
  revision: number;
}) {
  const [kits, setKits] = useState<Kit[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api<Kit[]>("/shop/bundles")
      .then((rows) => {
        if (live) setKits(rows);
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, [version, revision]);
  return (
    <section id="bundles" className="kit-collection">
      <h2>
        Shop gear bundles<span>.</span>
      </h2>
      {error && <p role="alert">{error}</p>}
      <div className="kit-grid">
        {kits.map((k) => (
          <section className="kit-card" key={k.code}>
            <div className="kit-photos">
              {k.items.map((i) => (
                <a key={i.sku} href={gearLink(i)}>
                  <img loading="lazy" src={i.image} alt={i.name} />
                </a>
              ))}
            </div>
            <div className="kit-body">
              <div className="kit-title">
                <h3>{k.name}</h3>
                <strong>{money(k.cents)}</strong>
              </div>
              {k.regular_cents > k.cents && (
                <small>Sale savings {money(k.regular_cents - k.cents)}</small>
              )}
              <details className="kit-contents">
                <summary>
                  Inside the kit (
                  {k.items.reduce((total, item) => total + item.quantity, 0)})
                </summary>
                <ul>
                  {k.items.map((i) => (
                    <li key={i.sku}>
                      <span>{i.quantity} ×</span>
                      <a href={gearLink(i)}>{i.name}</a>
                      <small>{i.specs.split(" · ")[0]}</small>
                    </li>
                  ))}
                </ul>
              </details>
              {k.available ? (
                <ActionForm
                  label={"Add " + k.name + " to bag"}
                  action={async () => {
                    try {
                      await api("/shop/bundles/" + k.code + "/add", {
                        version,
                      });
                    } finally {
                      await refresh();
                    }
                    return "Kit added to your bag.";
                  }}
                />
              ) : (
                <p>Kit currently unavailable.</p>
              )}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
