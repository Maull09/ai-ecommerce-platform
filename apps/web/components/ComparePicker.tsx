import { useEffect, useState } from "react";
import { Columns2, Plus } from "lucide-react";
import { api, money, problem, type Product } from "./client";

export function ComparePicker({
  items,
  add,
  clear,
}: {
  items: Product[];
  add: (p: Product) => void;
  clear: () => void;
}) {
  const [categories, setCategories] = useState<string[]>([]);
  const [chosen, setChosen] = useState("");
  const category = items[0]?.category || chosen;
  const [after, setAfter] = useState("");
  const [sku, setSku] = useState("");
  const [page, setPage] = useState<{
    key: string;
    rows: Product[];
    more: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const key = new URLSearchParams({ category, after }).toString();
  useEffect(() => {
    let live = true;
    api<string[]>("/shop/categories")
      .then((rows) => {
        if (live) setCategories(rows);
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!category) return;
    let live = true;
    const params = new URLSearchParams({ category });
    if (after) params.set("after", after);
    setError("");
    api<Product[]>("/shop/products?" + params)
      .then((rows) => {
        if (live) setPage({ key, rows, more: rows.length === 60 });
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, [key, category, after]);
  const rows = page?.key === key ? page.rows : [];
  const selected = rows.find(
    (p) => p.sku === sku && !items.some((i) => i.sku === p.sku),
  );
  return (
    <section className="compare-picker detail-block">
      <h2>
        <Columns2 size={21} /> Choose variants
      </h2>
      <p>Compare up to three variants in one category.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (selected && items.length < 3) {
            add(selected);
            setSku("");
          }
        }}
      >
        <label>
          Category
          <select
            value={category}
            disabled={items.length > 0}
            onChange={(e) => {
              setChosen(e.target.value);
              setAfter("");
              setSku("");
            }}
          >
            <option value="">Select category</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Product variant
          <select
            value={sku}
            disabled={!rows.length || items.length >= 3}
            onChange={(e) => setSku(e.target.value)}
          >
            <option value="">Select variant</option>
            {rows.map((p) => (
              <option
                key={p.sku}
                value={p.sku}
                disabled={items.some((i) => i.sku === p.sku)}
              >
                {p.name} · {p.specs.split(" · ")[0]} · {p.color} ·{" "}
                {money(p.cents)}
              </option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={!selected || items.length >= 3}>
          <Plus size={16} /> Add to comparison
        </button>
      </form>
      {after && (
        <button
          onClick={() => {
            setAfter("");
            setSku("");
          }}
        >
          First variants
        </button>
      )}
      {page?.key === key && page.more && (
        <button
          onClick={() => {
            setAfter(rows[rows.length - 1].sku);
            setSku("");
          }}
        >
          More variants
        </button>
      )}
      {items.length > 0 && (
        <button
          onClick={() => {
            clear();
            setAfter("");
            setChosen("");
            setSku("");
          }}
        >
          Clear selection
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
