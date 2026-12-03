"use client";
import { FormEvent, useEffect, useState } from "react";
import {
  api,
  problem,
  money,
  type Product,
  type Order,
} from "../../components/client";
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
  const [individual, setIndividual] = useState(false);
  async function search(next: typeof filter) {
    const state = await api("/shop/staff/state?" + new URLSearchParams(next));
    setFilter(next);
    setData(state);
  }
  const reload = () => search(filter);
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
            const credentials = Object.fromEntries(
              new FormData(e.currentTarget),
            );
            try {
              await api("/shop/staff/login", credentials);
              setError("");
              await reload();
            } catch (e) {
              setError(problem(e));
            }
          }}
        >
          <label>
            <span>
              <input
                type="checkbox"
                checked={individual}
                onChange={(e) => setIndividual(e.target.checked)}
              />{" "}
              Use individual staff account
            </span>
          </label>
          {individual && (
            <label>
              Staff login
              <input name="login" required autoComplete="username" />
            </label>
          )}
          <label>
            {individual ? "Staff password" : "Local staff key"}
            <input type="password" name="password" required />
          </label>
          <button>Sign in</button>
        </form>
      ) : (
        <>
          <p>
            Signed in as {data.member.login} · {data.member.role}
          </p>
          <ActionForm
            label="Sign out"
            action={async () => {
              await api("/shop/staff/logout", {});
              setData(null);
              setFilter({ reference: "", status: "" });
              setError("");
            }}
          />
          {data.member.role === "manager" && (
            <ManagerTools member={data.member} />
          )}
          {data.member.role !== "catalog" && (
            <WorkQueue
              member={data.member}
              revision={data}
              findOrder={(id) => {
                void search({ reference: id, status: "" })
                  .then(() =>
                    document.getElementById("fulfillment")?.scrollIntoView(),
                  )
                  .catch((e) => setError(problem(e)));
              }}
            />
          )}
          {data.member.role !== "fulfillment" && (
            <>
              <h2>Catalog</h2>
              <details>
                <summary>Create a variant</summary>
                <VariantForm reload={reload} />
              </details>
              {data.variants.map((v) => (
                <details key={v.sku}>
                  <summary>
                    {v.name} · {v.sku} · {money(v.cents)} · {v.available}{" "}
                    available · {v.published ? "Published" : "Draft"}
                  </summary>
                  <VariantForm v={v} reload={reload} />
                </details>
              ))}
            </>
          )}
          {data.member.role !== "catalog" && (
            <>
              <h2 id="fulfillment">Fulfillment</h2>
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
          {data.member.role !== "fulfillment" && (
            <>
              <h2>Promotions</h2>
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
          {data.member.role !== "catalog" && (
            <>
              <h2>Customer requests</h2>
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
          {data.member.role === "manager" && <h2>Shop activity</h2>}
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
