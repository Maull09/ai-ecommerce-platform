"use client";
import { useEffect, useState } from "react";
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
  const reload = async () => setSales(await api("/shop/staff/sales"));
  useEffect(() => {
    void reload().catch((e) => setError(problem(e)));
  }, []);
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open)
          void reload().catch((e) => setError(problem(e)));
      }}
    >
      <summary>Discounts and flash sales</summary>
      {error && <p role="alert">{error}</p>}
      <ActionForm
        label="Schedule sale"
        action={async (f) => {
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
          return "Sale scheduled.";
        }}
      >
        <label>
          Sale variant
          <select name="sku" required>
            {variants.map((p) => (
              <option key={p.sku} value={p.sku}>
                {p.name} · {p.sku}
              </option>
            ))}
          </select>
        </label>
        <label>
          Offer type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="discount">Discount</option>
            <option value="flash">Flash sale</option>
          </select>
        </label>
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
          <input type="datetime-local" name="end" required={kind === "flash"} />
        </label>
      </ActionForm>
      {sales.map((s) => (
        <div key={s.id} className="order">
          <strong>
            {s.sku} · {s.percent}% off · {s.status}
          </strong>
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
        </div>
      ))}
    </details>
  );
}
