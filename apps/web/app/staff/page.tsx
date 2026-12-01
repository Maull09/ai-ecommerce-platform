"use client";
import { FormEvent, useEffect, useState } from "react";
import {
  api,
  problem,
  money,
  type Product,
  type Order,
} from "../../components/client";
function VariantForm({
  v,
  reload,
}: {
  v?: Product;
  reload: () => Promise<void>;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      let image = v?.image ?? "/gear/summit.jpg";
      const file = data.get("photo") as File;
      if (file.size) {
        if (file.size > 2200000) throw new Error("Choose a JPEG under 2.2 MB.");
        const raw = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result).split(",")[1]);
          r.onerror = reject;
          r.readAsDataURL(file);
        });
        image = (await api("/shop/staff/image", { jpeg: raw })).image;
      }
      const { photo, ...fields } = Object.fromEntries(data);
      await api("/shop/staff/variant", {
        ...fields,
        image,
        cents: Math.round(Number(data.get("price")) * 100),
        available: Number(data.get("available")),
        expectedAvailable: v?.available,
        published: data.has("published"),
      });
      if (!v) form.reset();
      await reload();
      setError("Saved.");
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form" onSubmit={save}>
      <label>
        Product code (shared by its variants)
        <input
          name="product_code"
          pattern="[a-z0-9\-]+"
          maxLength={80}
          required
          readOnly={!!v}
          defaultValue={v?.product_code}
        />
      </label>
      {(["sku", "name", "category", "color", "specs"] as const).map((k) => (
        <label key={k}>
          {k === "sku" ? "SKU" : k[0].toUpperCase() + k.slice(1)}
          <input
            name={k}
            required
            readOnly={k === "sku" && !!v}
            defaultValue={v?.[k]}
          />
        </label>
      ))}
      <label>
        Price in USD
        <input
          name="price"
          type="number"
          step=".01"
          min=".01"
          defaultValue={v ? v.cents / 100 : undefined}
          required
        />
      </label>
      <label>
        Available units
        <input
          name="available"
          type="number"
          min="0"
          defaultValue={v?.available ?? 0}
          required
        />
      </label>
      <label>
        Product photo (JPEG)
        <input type="file" name="photo" accept="image/jpeg" />
      </label>
      <label>
        <span>
          <input
            type="checkbox"
            name="published"
            defaultChecked={v?.published}
          />{" "}
          Published
        </span>
      </label>
      <button className="primary" disabled={busy}>
        Save variant
      </button>
      <p role="status">{error}</p>
    </form>
  );
}
export default function Staff() {
  const [data, setData] = useState<{
      variants: Product[];
      orders: (Order & { delivery: { email: string; address: string } })[];
      metrics: { event: string; count: number }[];
      delayedMail: {
        order_id: string;
        kind: string;
        attempts: number;
        retry_at: string;
      }[];
    } | null>(null),
    [error, setError] = useState("");
  const reload = async () => setData(await api("/shop/staff/state"));
  useEffect(() => {
    void reload().catch(() => {});
  }, []);
  return (
    <main className="staff">
      <a href="/">← Fieldwork Supply</a>
      <h1>Staff workspace</h1>
      {error && <p role="alert">{error}</p>}
      {!data ? (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            const password = new FormData(e.currentTarget).get("password");
            try {
              await api("/shop/staff/login", { password });
              setError("");
              await reload();
            } catch (e) {
              setError(problem(e));
            }
          }}
        >
          <label>
            Local staff key
            <input type="password" name="password" required />
          </label>
          <button>Sign in</button>
        </form>
      ) : (
        <>
          <h2>Catalog</h2>
          <details>
            <summary>Create a variant</summary>
            <VariantForm reload={reload} />
          </details>
          {data.variants.map((v) => (
            <details key={v.sku}>
              <summary>
                {v.name} · {v.sku} · {money(v.cents)} · {v.available} available
                · {v.published ? "Published" : "Draft"}
              </summary>
              <VariantForm v={v} reload={reload} />
            </details>
          ))}
          <h2>Fulfillment</h2>
          {data.delayedMail.map((job) => (
            <p role="status" key={job.order_id + job.kind}>
              Order {job.order_id.slice(0, 8)} · {job.kind} email pending after{" "}
              {job.attempts} attempts. Next retry{" "}
              {new Date(job.retry_at).toLocaleTimeString()}.
            </p>
          ))}
          {!data.orders.length && <p>No orders yet.</p>}
          {data.orders.map((o) => (
            <details key={o.id}>
              <summary>
                {o.id.slice(0, 8)} · {o.status} · {money(o.summary.total)}
              </summary>
              <p>
                {o.delivery.email} · {o.delivery.address}
              </p>
              {o.summary.items.map((i) => (
                <p key={i.sku}>
                  {i.quantity} × {i.name} · {i.sku}
                </p>
              ))}
              {o.tracking && (
                <p>
                  {o.carrier} · {o.tracking}
                </p>
              )}
              {o.status === "paid" && (
                <form
                  className="form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    try {
                      await api("/shop/staff/ship", { id: o.id, ...fields });
                      await reload();
                    } catch (e) {
                      setError(problem(e));
                    }
                  }}
                >
                  <label>
                    Carrier
                    <input name="carrier" required />
                  </label>
                  <label>
                    Tracking number
                    <input name="tracking" required />
                  </label>
                  <button>Mark shipped</button>
                </form>
              )}
            </details>
          ))}
          <h2>Shop activity</h2>
          {data.metrics.map((m) => (
            <p key={m.event}>
              {m.event.replaceAll("_", " ")} · {m.count}
            </p>
          ))}
        </>
      )}
    </main>
  );
}
