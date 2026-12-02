import { useEffect, useState } from "react";
import { api, money, problem, type Product } from "./client";

export function Comparison({
  items,
  remove,
}: {
  items: Product[];
  remove: (p: Product) => void;
}) {
  const fields: [string, (p: Product) => string][] = [
    ["Price", (p) => money(p.cents)],
    ["Color", (p) => p.color],
    [
      "Capacity",
      (p) => (p.capacity_l ? Number(p.capacity_l) + " L" : "Unknown"),
    ],
    [
      "Laptop fit",
      (p) => (p.laptop_inches ? p.laptop_inches + " inches" : "Unknown"),
    ],
    ["Waterproof shell", (p) => (p.waterproof ? "Yes" : "Unknown")],
    ["In stock", (p) => String(p.available)],
    ["Specifications", (p) => p.specs || "Unknown"],
  ];
  return (
    <div className="table-scroll">
      <table className="gear-table">
        <caption>Selected variants</caption>
        <thead>
          <tr>
            <th scope="col">Feature</th>
            {items.map((p) => (
              <th scope="col" key={p.sku}>
                {p.name}
                <small>{p.specs.split(" · ")[0]}</small>
                <button
                  onClick={() => remove(p)}
                  aria-label={"Remove " + p.sku + " from comparison"}
                >
                  Remove
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fields.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {items.map((p) => (
                <td key={p.sku}>{value(p)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function FitGuide({ items }: { items: Product[] }) {
  if (!items.length) return null;
  const torso = items.some((v) => v.torso_min_cm != null);
  return (
    <details className="gear-section">
      <summary>Size and fit guide</summary>
      {torso && (
        <p>
          Measure from the bony bump at the base of your neck down your spine to
          the level of the tops of your hip bones. Match this torso length to a
          pack below.
        </p>
      )}
      <ul>
        {items.map((v) => (
          <li key={v.sku}>
            <strong>
              {v.color} · {v.specs.split(" · ")[0]}
            </strong>
            <br />
            {v.torso_min_cm != null
              ? "Torso " + v.torso_min_cm + "–" + v.torso_max_cm + " cm. "
              : ""}
            {v.specs.split(" · ").slice(1).join(" · ")}
          </li>
        ))}
      </ul>
    </details>
  );
}
type Reviews = {
  count: number;
  average: number | null;
  eligible: boolean;
  entries: { rating: number; body: string }[];
};
export function ProductReviews({ code }: { code: string }) {
  const [data, setData] = useState<Reviews | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [sort, setSort] = useState("newest"),
    [stars, setStars] = useState("");
  const base = "/shop/product/" + encodeURIComponent(code) + "/reviews";
  const path = base + "?sort=" + sort + (stars ? "&stars=" + stars : "");
  useEffect(() => {
    let active = true;
    api<Reviews>(path)
      .then((v) => {
        if (active) setData(v);
      })
      .catch((e) => {
        if (active) setError(problem(e));
      });
    return () => {
      active = false;
    };
  }, [path]);
  return (
    <section className="gear-section">
      <h3>Ratings and reviews</h3>
      {error && <p role="alert">{error}</p>}
      {data ? (
        <>
          <p>
            {data.count
              ? data.average +
                " / 5 · " +
                data.count +
                " verified " +
                (data.count === 1 ? "review" : "reviews")
              : "No reviews yet."}
          </p>
          <div className="catalog-controls">
            <label>
              Review order
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {["newest", "oldest", "highest", "lowest"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Star rating
              <select value={stars} onChange={(e) => setStars(e.target.value)}>
                <option value="">All ratings</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          {stars && !data.entries.length && <p>No reviews at this rating.</p>}
          {data.entries.map((r, i) => (
            <blockquote key={i}>
              <strong>{r.rating} / 5</strong>
              <p>{r.body}</p>
            </blockquote>
          ))}
          {data.eligible ? (
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fields = new FormData(form);
                setBusy(true);
                setError("");
                try {
                  await api(base, {
                    rating: Number(fields.get("rating")),
                    body: fields.get("body"),
                  });
                  setData(await api(path));
                  form.reset();
                } catch (e) {
                  setError(problem(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Your rating
                <select name="rating" defaultValue="" required>
                  <option disabled value="">
                    Choose a rating
                  </option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Your review
                <textarea name="body" required maxLength={1200} />
              </label>
              <button disabled={busy}>Save review</button>
            </form>
          ) : (
            <small>
              Sign in with an account that has purchased this gear to write a
              review.
            </small>
          )}
        </>
      ) : (
        !error && <p>Loading reviews…</p>
      )}
    </section>
  );
}
