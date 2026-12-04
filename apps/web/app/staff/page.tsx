"use client";
import { FormEvent, useEffect, useState } from "react";
import {
  api,
  problem,
  money,
  type Product,
  type Order,
} from "../../components/client";
import { ChoiceField } from "../../components/ChoiceField";
import { OrderLines } from "../../components/DashboardGear";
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
        created: string;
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
  const [editor, setEditor] = useState<string | null>(null);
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
            setEditor(null);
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
                setEditor(null);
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
              {editor !== null ? (
                <section className="dash-record">
                  <button onClick={() => setEditor(null)}>
                    Back to catalog
                  </button>
                  <h2>{editor ? "Edit variant" : "Create a variant"}</h2>
                  <VariantForm
                    key={editor}
                    v={data.variants.find((v) => v.sku === editor)}
                    reload={reload}
                  />
                </section>
              ) : (
                <>
                  <button onClick={() => setEditor("")}>
                    Create a variant
                  </button>
                  <div className="inventory-list">
                    {data.variants.map((v) => (
                      <button
                        key={v.sku}
                        className="inventory-row"
                        onClick={() => setEditor(v.sku)}
                      >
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
                      </button>
                    ))}
                  </div>
                </>
              )}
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
                <ChoiceField
                  name="status"
                  label="Order status"
                  initial={filter.status}
                  options={[
                    { value: "", label: "All statuses" },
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
                  ]}
                />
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
                <article className="dash-record staff-order" key={o.id}>
                  <div className="record-head">
                    <h2>Order #{o.id.slice(0, 8)}</h2>
                    <span className="staff-status">{o.status}</span>
                    <b>{money(o.summary.total)}</b>
                  </div>
                  <dl className="record-facts">
                    <div>
                      <dt>Placed</dt>
                      <dd>{new Date(o.created).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Customer</dt>
                      <dd>{o.delivery.email}</dd>
                    </div>
                    <div>
                      <dt>
                        {o.delivery.shipping === "pickup"
                          ? "Pickup"
                          : "Ship to"}
                      </dt>
                      <dd>
                        {o.delivery.shipping === "pickup"
                          ? o.delivery.pickup
                          : o.delivery.address}
                      </dd>
                    </div>
                    {o.summary.location && (
                      <div>
                        <dt>Fulfill from</dt>
                        <dd>{o.summary.location}</dd>
                      </div>
                    )}
                  </dl>
                  <OrderLines items={o.summary.items} showSku />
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
                    </section>
                  )}
                  {o.tracking && (
                    <p>
                      {o.carrier} · {o.tracking}
                    </p>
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
                </article>
              ))}
            </>
          )}
          {area === "promotions" && data.member.role !== "fulfillment" && (
            <>
              <SaleDesk variants={data.variants} />
              <section className="dash-record">
                <h2>Promotion codes</h2>
                <div className="promo-grid">
                  {data.promotions.map((p) => (
                    <article className="promo-code" key={p.code}>
                      <span className="staff-status">
                        {p.active ? "Active" : "Inactive"}
                      </span>
                      <h3>{p.code}</h3>
                      <strong>{p.percent}% off</strong>
                    </article>
                  ))}
                  {!data.promotions.length && <p>No promotion codes yet.</p>}
                </div>
              </section>
              <section className="dash-record">
                <h2>Create or update a code</h2>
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
              </section>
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
                <article key={r.id} className="dash-record support-request">
                  <small>
                    {r.kind === "question"
                      ? "Product question"
                      : "Chat handoff"}
                  </small>
                  <h3>{r.text}</h3>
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
                </article>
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
