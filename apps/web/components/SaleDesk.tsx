"use client";
import { useEffect, useState } from "react";
import { ChoiceField } from "./ChoiceField";
import { ActionForm } from "./ActionForm";
import { api, problem, type Product } from "./client";
type Offer = {
  id: string;
  sku: string;
  name: string;
  kind: string;
  percent: number;
  starts_at: string;
  ends_at: string | null;
  status: string;
};
export function SaleDesk({ variants }: { variants: Product[] }) {
  const [sales, setSales] = useState<Offer[]>([]),
    [error, setError] = useState(""),
    [kind, setKind] = useState("discount");
  const [query, setQuery] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const photos = new Map(variants.map((p) => [p.sku, p.image]));
  const matches = variants.filter((p) =>
    (p.name + " " + p.sku).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const reload = async () => setSales(await api("/shop/staff/sales"));
  useEffect(() => {
    void reload().catch((e) => setError(problem(e)));
  }, []);
  return (
    <section className="dash-record">
      <div className="record-head">
        <h2>{scheduling ? "Schedule a sale" : "Discounts and flash sales"}</h2>
        <button
          onClick={() => {
            setScheduling(!scheduling);
            setQuery("");
            setKind("discount");
          }}
        >
          {scheduling ? "Back to offers" : "New offer"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {scheduling ? (
        <ActionForm
          label="Schedule sale"
          action={async (f) => {
            if (!f.get("sku")) throw new Error("Choose a sale variant.");
            const date = (name: string) =>
              f.get(name) ? new Date(String(f.get(name))).toISOString() : null;
            await api("/shop/staff/sales", {
              sku: f.get("sku"),
              kind,
              percent: Number(f.get("percent")),
              start: date("start") ?? new Date().toISOString(),
              end: date("end"),
            });
            await reload();
            setScheduling(false);
            return "Sale scheduled.";
          }}
        >
          <label>
            Find a variant
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Product name or SKU"
            />
          </label>
          <fieldset className="variant-choices">
            <legend>Sale variant</legend>
            <div>
              {matches.map((p) => (
                <label key={p.sku}>
                  <input type="radio" name="sku" required value={p.sku} />
                  <span>
                    {p.name}
                    <small>{p.sku}</small>
                  </span>
                </label>
              ))}
              {!matches.length && <p>No matching variants.</p>}
            </div>
          </fieldset>
          <ChoiceField
            label="Offer type"
            name="kind"
            options={[
              { value: "discount", label: "Discount" },
              { value: "flash", label: "Flash sale" },
            ]}
            initial={kind}
            onChange={setKind}
          />
          <label>
            Percent off
            <input type="number" name="percent" min={1} max={90} required />
          </label>
          <label>
            Start in local time (blank for now)
            <input type="datetime-local" name="start" />
          </label>
          <label>
            End in local time
            <input
              type="datetime-local"
              name="end"
              required={kind === "flash"}
            />
          </label>
        </ActionForm>
      ) : (
        <div className="offer-list">
          {!sales.length && !error && <p>No offers yet.</p>}
          {sales.map((s) => (
            <article key={s.id} className="offer-record">
              <div className="record-head">
                {photos.get(s.sku) && (
                  <img
                    loading="lazy"
                    className="gear-thumb"
                    alt=""
                    src={photos.get(s.sku)}
                  />
                )}
                <span>
                  <strong>{s.name}</strong>
                  <small>{s.sku}</small>
                </span>
                <span className="staff-status">{s.status}</span>
                <b>{s.percent}% off</b>
              </div>
              <p>
                {s.kind === "flash" ? "Flash sale" : "Discount"} ·{" "}
                {new Date(s.starts_at).toLocaleString()} –{" "}
                {s.ends_at
                  ? new Date(s.ends_at).toLocaleString()
                  : "Until cancelled"}
              </p>
              {["Live", "Scheduled"].includes(s.status) && (
                <ActionForm
                  label="Cancel offer"
                  action={async () => {
                    await api("/shop/staff/sales/cancel", { id: s.id });
                    await reload();
                  }}
                />
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
