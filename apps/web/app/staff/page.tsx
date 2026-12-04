"use client";
import { FormEvent, useEffect, useState } from "react";
import {
  api,
  problem,
  money,
  type Product,
  type Order,
} from "../../components/client";
import { StaffLogin } from "../../components/StaffLogin";
import {
  StaffWorkspace,
  type StaffArea,
} from "../../components/StaffWorkspace";
import { SaleDesk } from "../../components/SaleDesk";
import { ActionForm } from "../../components/ActionForm";
import {
  ManagerTools,
  WorkQueue,
  type Member,
} from "../../components/StaffOperations";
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
      const gallery = [...(v?.gallery ?? [])];
      const detail = data.get("detailPhoto") as File;
      if (detail.size) {
        if (detail.size > 2200000)
          throw new Error("Choose a JPEG under 2.2 MB.");
        const jpeg = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result).split(",")[1]);
          r.onerror = reject;
          r.readAsDataURL(detail);
        });
        gallery.push({
          image: (await api("/shop/staff/image", { jpeg })).image,
          label: String(data.get("caption") || "Product detail"),
        });
      }
      const { photo, detailPhoto, ...fields } = Object.fromEntries(data);
      await api("/shop/staff/variant", {
        ...fields,
        gallery,
        releaseDate: data.get("releaseDate") || null,
        image,
        cents: Math.round(Number(data.get("price")) * 100),
        available: Number(data.get("available")),
        expectedAvailable: v?.available,
        trailhead: Number(data.get("trailhead")),
        expectedTrailhead: v?.trailhead,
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
        Available units (all locations)
        <input
          name="available"
          type="number"
          min="0"
          defaultValue={v?.available ?? 0}
          required
        />
      </label>
      <label>
        Units at Trailhead (remaining units are at Downtown)
        <input
          type="number"
          name="trailhead"
          min="0"
          defaultValue={v?.trailhead ?? 0}
          required
        />
      </label>
      <label>
        Preorder release date
        <input
          name="releaseDate"
          type="date"
          defaultValue={v?.release_date?.slice(0, 10)}
        />
      </label>
      <label>
        Add gallery photo
        <input name="detailPhoto" type="file" accept="image/jpeg" />
      </label>
      <label>
        Gallery photo caption
        <input name="caption" maxLength={100} />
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
      member: Member;
      promotions: { code: string; percent: number; active: boolean }[];
      questions: { id: string; sku: string; question: string }[];
      handoffs: { id: string; excerpt: string }[];
      variants: Product[];
      orders: (Order & {
        delivery: {
          email: string;
          address: string;
          shipping: string;
          pickup?: string;
        };
      })[];
      metrics: { event: string; count: number }[];
      delayedMail: {
        order_id: string;
        kind: string;
        attempts: number;
        retry_at: string;
      }[];
    } | null>(null),
    [error, setError] = useState("");
  const [filter, setFilter] = useState({ reference: "", status: "" });
  const [area, setArea] = useState<StaffArea>("overview");
  const [loading, setLoading] = useState(true);
  async function search(next: typeof filter) {
    const state = await api("/shop/staff/state?" + new URLSearchParams(next));
    setFilter(next);
    setData(state);
  }
  const reload = () => search(filter);
  function openOrder(id: string) {
    void search({ reference: id, status: "" })
      .then(() => setArea("orders"))
      .catch((e) => setError(problem(e)));
  }
  useEffect(() => {
    void reload()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  return (
    <main className="staff staff-app">
      {loading ? (
        <p>Loading workspace…</p>
      ) : !data ? (
        <StaffLogin signedIn={reload} />
      ) : (
        <StaffWorkspace
          member={data.member}
          area={area}
          select={(next) => {
            setArea(next);
            if (next === "overview" && (filter.reference || filter.status))
              void search({ reference: "", status: "" }).catch((e) =>
                setError(problem(e)),
              );
          }}
          counts={{
            orders: data.orders.length,
            catalog: data.variants.length,
            support: data.questions.length + data.handoffs.length,
            promotions: data.promotions.filter((p) => p.active).length,
          }}
          signOut={
            <ActionForm
              label="Sign out"
              action={async () => {
                await api("/shop/staff/logout", {});
                setData(null);
                setArea("overview");
                setFilter({ reference: "", status: "" });
                setError("");
              }}
            />
          }
        >
          {error && <p role="alert">{error}</p>}
          {area === "overview" && data.member.role !== "catalog" && (
            <section className="staff-brief">
              <h2>Latest orders</h2>
              {!data.orders.length && <p>No orders yet.</p>}
              {data.orders.slice(0, 5).map((o) => (
                <button key={o.id} onClick={() => openOrder(o.id)}>
                  <strong>#{o.id.slice(0, 8)}</strong>
                  <span className="staff-status">{o.status}</span>
                  <b>{money(o.summary.total)}</b>
                </button>
              ))}
            </section>
          )}
          {area === "overview" && data.member.role !== "fulfillment" && (
            <section className="staff-brief">
              <h2>Lowest stock</h2>
              {!data.variants.length && <p>No variants yet.</p>}
              {[...data.variants]
                .sort(
                  (a, b) =>
                    a.available - b.available || a.sku.localeCompare(b.sku),
                )
                .slice(0, 3)
                .map((v) => (
                  <div className="stock-brief" key={v.sku}>
                    <img src={v.image} alt="" />
                    <span>
                      <strong>{v.name}</strong>
                      <small>{v.sku}</small>
                    </span>
                    <b>{v.available} left</b>
                  </div>
                ))}
            </section>
          )}
          {area === "team" && data.member.role === "manager" && (
            <ManagerTools member={data.member} />
          )}
          {area === "queue" && data.member.role !== "catalog" && (
            <WorkQueue
              member={data.member}
              revision={data}
              findOrder={openOrder}
            />
          )}
          {area === "catalog" && data.member.role !== "fulfillment" && (
            <>
              <details>
                <summary>Create a variant</summary>
                <VariantForm reload={reload} />
              </details>
              {data.variants.map((v) => (
                <details key={v.sku}>
                  <summary>
                    <span className="inventory-row">
                      <img loading="lazy" src={v.image} alt="" />
                      <span>
                        <strong>{v.name}</strong>
                        <small>{v.sku}</small>
                      </span>
                      <span>{money(v.cents)}</span>
                      <span>{v.available} available</span>
                      <span className="staff-status">
                        {v.published ? "Published" : "Draft"}
                      </span>
                    </span>
                  </summary>
                  <VariantForm v={v} reload={reload} />
                </details>
              ))}
            </>
          )}
          {area === "orders" && data.member.role !== "catalog" && (
            <>
              <ActionForm
                key={filter.reference + filter.status}
                label="Search orders"
                action={async (f) => {
                  await search({
                    reference: String(f.get("reference") ?? ""),
                    status: String(f.get("status") ?? ""),
                  });
                }}
              >
                <label>
                  Order reference
                  <input
                    name="reference"
                    defaultValue={filter.reference}
                    maxLength={36}
                  />
                </label>
                <label>
                  Order status
                  <select name="status" defaultValue={filter.status}>
                    <option value="">All statuses</option>
                    {[
                      "pending",
                      "paid",
                      "shipped",
                      "ready",
                      "delivered",
                      "collected",
                      "refunded",
                      "expired",
                      "declined",
                      "exception",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </ActionForm>
              {data.delayedMail.map((job) => (
                <p role="status" key={job.order_id + job.kind}>
                  Order {job.order_id.slice(0, 8)} · {job.kind} email pending
                  after {job.attempts} attempts. Next retry{" "}
                  {new Date(job.retry_at).toLocaleTimeString()}.
                </p>
              ))}
              {!data.orders.length && <p>No orders match this search.</p>}
              {data.orders.map((o) => (
                <details key={o.id}>
                  <summary>
                    <span className="order-row">
                      <strong>#{o.id.slice(0, 8)}</strong>
                      <span className="staff-status">{o.status}</span>
                      <b>{money(o.summary.total)}</b>
                    </span>
                  </summary>
                  <p>
                    {o.delivery.email} · {o.delivery.address}
                  </p>
                  {o.summary.items.map((i) => (
                    <p key={i.sku}>
                      {i.quantity} × {i.name} · {i.sku}
                    </p>
                  ))}
                  {o.summary.location && (
                    <p>Fulfill from {o.summary.location}</p>
                  )}
                  {!!o.summary.giftFee && (
                    <section aria-label="Gift slip">
                      <h3>Gift slip</h3>
                      <a
                        href={"/staff/gift/" + o.id}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open printable gift slip
                      </a>
                      <p>{o.summary.giftMessage || "Gift wrapped"}</p>
                      <ul>
                        {o.summary.items.map((i) => (
                          <li key={i.sku}>
                            {i.quantity} × {i.name} · {i.sku}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  {o.tracking && (
                    <p>
                      {o.carrier} · {o.tracking}
                    </p>
                  )}
                  {o.delivery.shipping === "pickup" && (
                    <p>Pickup at {o.delivery.pickup}</p>
                  )}
                  {(["ready", "collected", "delivered", "refunded"] as const)
                    .filter((s) =>
                      s === "ready"
                        ? o.delivery.shipping === "pickup" &&
                          o.status === "paid"
                        : s === "collected"
                          ? o.status === "ready"
                          : s === "delivered"
                            ? o.status === "shipped"
                            : [
                                "paid",
                                "ready",
                                "collected",
                                "delivered",
                                "shipped",
                              ].includes(o.status),
                    )
                    .map((s) => (
                      <ActionForm
                        key={s}
                        label={
                          s === "refunded"
                            ? "Issue full simulated refund"
                            : "Mark " + s
                        }
                        action={async () => {
                          await api("/shop/staff/progress", {
                            id: o.id,
                            status: s,
                          });
                          await reload();
                        }}
                      />
                    ))}
                  {o.status === "paid" && o.delivery.shipping !== "pickup" && (
                    <form
                      className="form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const fields = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        try {
                          await api("/shop/staff/ship", {
                            id: o.id,
                            ...fields,
                          });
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
            </>
          )}
          {area === "promotions" && data.member.role !== "fulfillment" && (
            <>
              <SaleDesk variants={data.variants} />
              <ul>
                {data.promotions.map((p) => (
                  <li key={p.code}>
                    {p.code} · {p.percent}% · {p.active ? "Active" : "Inactive"}
                  </li>
                ))}
              </ul>
              <details>
                <summary>Create or update a code</summary>
                <ActionForm
                  label="Save promotion"
                  action={async (f) => {
                    await api("/shop/staff/promotion", {
                      code: f.get("code"),
                      percent: Number(f.get("percent")),
                      active: f.has("active"),
                    });
                    await reload();
                  }}
                >
                  <label>
                    Code
                    <input required name="code" minLength={2} maxLength={40} />
                  </label>
                  <label>
                    Discount percent
                    <input
                      required
                      type="number"
                      name="percent"
                      min="1"
                      max="100"
                    />
                  </label>
                  <label>
                    <span>
                      <input type="checkbox" name="active" defaultChecked />{" "}
                      Active
                    </span>
                  </label>
                </ActionForm>
              </details>
            </>
          )}
          {area === "support" && data.member.role !== "catalog" && (
            <>
              {!data.questions.length && !data.handoffs.length && (
                <p>No customer requests are waiting.</p>
              )}
              {[
                ...data.questions.map((q) => ({
                  id: q.id,
                  kind: "question",
                  text: q.sku + " · " + q.question,
                })),
                ...data.handoffs.map((h) => ({
                  id: h.id,
                  kind: "handoff",
                  text: h.excerpt,
                })),
              ].map((r) => (
                <details key={r.id}>
                  <summary>{r.text}</summary>
                  <ActionForm
                    label="Send reply"
                    action={async (f) => {
                      await api("/shop/staff/respond", {
                        kind: r.kind,
                        id: r.id,
                        reply: f.get("reply"),
                      });
                      await reload();
                    }}
                  >
                    <label>
                      Staff reply
                      <textarea required name="reply" maxLength={1500} />
                    </label>
                  </ActionForm>
                </details>
              ))}
            </>
          )}
          {area === "activity" &&
            data.member.role === "manager" &&
            (data.metrics.length ? (
              <dl className="staff-metrics">
                {data.metrics.map((m) => (
                  <div key={m.event}>
                    <dt>{m.event.replaceAll("_", " ")}</dt>
                    <dd>{m.count}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>No activity recorded yet.</p>
            ))}
        </StaffWorkspace>
      )}
    </main>
  );
}
