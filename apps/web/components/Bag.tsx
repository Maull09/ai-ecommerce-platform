"use client";
import { useEffect, useState } from "react";
import { BuyAgain } from "./CustomerPanel";
import { Minus, Plus } from "lucide-react";
import {
  api,
  money,
  problem,
  type Cart,
  type Summary,
  type Order,
  type Line,
} from "./client";
export function Bag({
  bag,
  change,
  onUpdate,
  initialQuote = null,
}: {
  bag: Cart;
  change: (line: Line, n: number) => Promise<void>;
  onUpdate: () => Promise<void>;
  initialQuote?: (Summary & { id: string }) | null;
}) {
  const [quote, setQuote] = useState<(Summary & { id: string }) | null>(
    initialQuote,
  );
  const [session, setSession] = useState<{
    id: string;
    access?: string;
    status: string;
  } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const refresh = async () => setOrders(await api<Order[]>("/shop/orders"));
  useEffect(() => {
    void refresh().catch((e) => setError(problem(e)));
  }, [bag.version]);
  useEffect(() => {
    if (!orders.some((o) => o.status === "pending")) return;
    const t = setInterval(
      () => void refresh().catch((e) => setError(problem(e))),
      2000,
    );
    return () => clearInterval(t);
  }, [orders]);
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  };
  async function openPayment(id: string) {
    const s = await api("/shop/checkout", { quoteId: id });
    setSession(s);
    setQuote(null);
    await onUpdate();
    await refresh();
  }
  const pending =
    session?.access &&
    orders.find((o) => o.id === session.id)?.status === "pending";
  return (
    <section className="bag">
      <h3>Your bag</h3>
      {!bag.items.length && <p className="muted">Your bag is empty.</p>}
      {bag.items.map((p) => (
        <div className="bagline" key={p.sku}>
          <img src={p.image} alt="" />
          <div>
            <strong>{p.name}</strong>
            <small>
              {p.color} · {p.specs.split(" · ")[0]}
            </small>
            <div className="stepper">
              <button
                aria-label={"Remove one " + p.name}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    setQuote(null);
                    await change(p, p.quantity - 1);
                  })
                }
              >
                <Minus size={14} />
              </button>
              {p.quantity}
              <button
                aria-label={"Add one " + p.name}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    setQuote(null);
                    await change(p, p.quantity + 1);
                  })
                }
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
          <b>{money(p.quantity * p.cents)}</b>
        </div>
      ))}
      {bag.items.length > 0 && (
        <form
          className="form"
          onChange={() => setQuote(null)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await api("/shop/delivery", data);
              setQuote(await api("/shop/quote", {}));
              await onUpdate();
            });
          }}
        >
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              defaultValue={bag.delivery?.email}
            />
          </label>
          <label>
            Delivery address
            <textarea
              name="address"
              minLength={5}
              maxLength={400}
              required
              defaultValue={bag.delivery?.address}
            />
          </label>
          <label>
            Shipping
            <select
              name="shipping"
              defaultValue={bag.delivery?.shipping ?? "standard"}
            >
              <option value="standard">
                Standard · $5, free at $75 or more
              </option>
              <option value="express">Express · $12</option>
            </select>
          </label>
          <button className="primary" disabled={busy}>
            Review total
          </button>
        </form>
      )}
      {quote && bag.items.length > 0 && (
        <div className="review">
          <h3>Order review</h3>
          <p>
            Items <b>{money(quote.subtotal)}</b>
          </p>
          <p>
            Shipping <b>{money(quote.freight)}</b>
          </p>
          <p>
            Demo tax (5%) <b>{money(quote.tax)}</b>
          </p>
          <p>
            Total in USD <b>{money(quote.total)}</b>
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => run(() => openPayment(quote.id))}
          >
            Continue to payment
          </button>
        </div>
      )}
      {pending && (
        <div className="review">
          <h3>Test payment</h3>
          <p>
            Amount{" "}
            <b>
              {money(orders.find((o) => o.id === session!.id)!.summary.total)}
            </b>
          </p>
          <div className="actions">
            {(["approve", "decline", "delay"] as const).map((action) => (
              <button
                key={action}
                disabled={busy}
                className={action === "approve" ? "primary" : ""}
                onClick={() =>
                  run(async () => {
                    await api("/sim/action", {
                      action,
                      access: session!.access,
                    });
                    setSession(null);
                    await refresh();
                  })
                }
              >
                {action === "approve"
                  ? "Approve payment"
                  : action === "delay"
                    ? "Delay 8 seconds"
                    : "Decline"}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {orders.length > 0 && (
        <>
          <h3>Recent orders</h3>
          {orders.map((o) => (
            <div className="order" key={o.id}>
              <strong>{o.summary.items.map((i) => i.name).join(", ")}</strong>
              <small>
                {o.id.slice(0, 8)} · {money(o.summary.total)} · {o.status}
              </small>
              <BuyAgain
                order={o}
                bag={bag}
                refresh={async () => {
                  setQuote(null);
                  await onUpdate();
                }}
              />
              {o.tracking && (
                <small>
                  {o.carrier} · {o.tracking}
                </small>
              )}
              {o.status === "pending" && !pending && (
                <button onClick={() => run(() => openPayment(o.id))}>
                  Reopen payment
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
