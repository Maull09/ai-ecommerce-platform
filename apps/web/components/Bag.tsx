"use client";
import { useEffect, useState } from "react";
import {
  estimate,
  pickupLocations,
} from "../../../packages/commerce/src/delivery";
import { OrderSupport } from "./OrderSupport";
import { Timeline } from "./Timeline";
import { preorder } from "./client";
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
  standalone = false,
}: {
  standalone?: boolean;
  bag: Cart;
  change: (line: Line, n: number) => Promise<void>;
  onUpdate: () => Promise<void>;
  initialQuote?: (Summary & { id: string }) | null;
}) {
  const [shipping, setShipping] = useState(
    bag.delivery?.shipping ?? "standard",
  );
  const delivery = bag.delivery ?? bag.defaultDelivery;
  const [gift, setGift] = useState(bag.delivery?.gift ?? false);
  const [giftMessage, setGiftMessage] = useState(
    bag.delivery?.giftMessage ?? "",
  );
  const [zone, setZone] = useState(bag.delivery?.zone ?? "local");
  const release = bag.items
    .map((i) => i.release_date?.slice(0, 10) ?? "")
    .sort()
    .pop();
  function windowFor(method: string) {
    const w = estimate({ shipping: method, zone }, release);
    return w.from === w.to ? w.from : w.from + " to " + w.to;
  }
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
    if (standalone || session?.id)
      void refresh().catch((e) => setError(problem(e)));
  }, [bag.version, standalone, session?.id]);
  const currentOrder = orders.find((o) => o.id === session?.id);
  const awaitingPayment = standalone
    ? orders.some((o) => o.status === "pending")
    : currentOrder?.status === "pending";
  useEffect(() => {
    if (!awaitingPayment) return;
    const t = setInterval(
      () => void refresh().catch((e) => setError(problem(e))),
      2000,
    );
    return () => clearInterval(t);
  }, [awaitingPayment]);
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
  const pending = session?.access && currentOrder?.status === "pending";
  return (
    <section className={standalone ? "bag bag-page" : "bag"}>
      <div className="bag-items">
        {standalone && <h2>Items in your bag</h2>}
        {!standalone && <h3>Your bag</h3>}
        {!bag.items.length && <p className="muted">Your bag is empty.</p>}
        {[false, true].map((upcoming) => (
          <div key={String(upcoming)}>
            {upcoming && bag.items.some(preorder) && (
              <>
                <h4>Preorders</h4>
                <p>
                  Pay at checkout. An order with preorder items is fulfilled
                  together after release.
                </p>
              </>
            )}
            {bag.items
              .filter((p) => preorder(p) === upcoming)
              .map((p) => (
                <div className="bagline" key={p.sku}>
                  <img src={p.image} alt="" />
                  <div>
                    <strong>{p.name}</strong>
                    {upcoming && (
                      <small>
                        Expected release {p.release_date?.slice(0, 10)}
                      </small>
                    )}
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
          </div>
        ))}
      </div>
      {bag.items.length > 0 && (
        <form
          className="form"
          onChange={() => setQuote(null)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await api("/shop/delivery", { ...data, gift });
              setQuote(await api("/shop/quote", {}));
              await onUpdate();
            });
          }}
        >
          {standalone && <h2>Delivery &amp; checkout</h2>}
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              defaultValue={delivery?.email}
            />
          </label>
          {shipping !== "pickup" && (
            <label>
              Delivery address
              <textarea
                name="address"
                minLength={5}
                maxLength={400}
                required
                defaultValue={delivery?.address}
              />
            </label>
          )}
          <label>
            Shipping
            <select
              name="shipping"
              value={shipping}
              onChange={(e) => setShipping(e.target.value)}
            >
              <option value="standard">
                Standard · $5, free at $75 or more · {windowFor("standard")}
              </option>
              <option value="express">
                Express · $12 · {windowFor("express")}
              </option>
              <option value="pickup">
                Store pickup · Free · {windowFor("pickup")}
              </option>
            </select>
          </label>
          {shipping === "pickup" ? (
            <label>
              Pickup location
              <select name="pickup" defaultValue={bag.delivery?.pickup}>
                {pickupLocations.map((place) => (
                  <option key={place}>{place}</option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Destination zone
              <select
                name="zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                <option value="local">Local area</option>
                <option value="regional">Regional</option>
              </select>
            </label>
          )}
          <div className="gift-option">
            <label className="gift-toggle">
              <input
                type="checkbox"
                checked={gift}
                onChange={(e) => setGift(e.target.checked)}
              />
              <span>Gift wrapping</span>
              <strong>$4</strong>
            </label>
            {gift && (
              <label>
                Gift message (optional)
                <textarea
                  name="giftMessage"
                  maxLength={400}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                />
              </label>
            )}
          </div>
          <label>
            Promotion code
            <input
              name="promo"
              defaultValue={bag.delivery?.promo}
              maxLength={40}
            />
          </label>
          {(bag.points ?? 0) > 0 && (
            <label>
              Redeem points ({bag.points} available, 1 point = $0.01)
              <input
                type="number"
                name="points"
                min="0"
                max={bag.points}
                defaultValue={bag.delivery?.points ?? 0}
              />
            </label>
          )}
          <button className="primary" disabled={busy}>
            Review total
          </button>
        </form>
      )}
      {quote && bag.items.length > 0 && (
        <div className="review">
          <h3>Order review</h3>
          {quote.estimate && (
            <p>
              {quote.shipping === "pickup"
                ? "Estimated pickup at " + quote.estimate.pickup
                : "Estimated arrival"}{" "}
              · {quote.estimate.from} to {quote.estimate.to}
            </p>
          )}
          {!!quote.giftFee && (
            <p>
              Gift wrapping <b>{money(quote.giftFee)}</b>
            </p>
          )}
          {quote.giftMessage && (
            <p className="gift-message">{quote.giftMessage}</p>
          )}
          {!!quote.saleSavings && (
            <p>
              Sale savings included in item prices{" "}
              <b>{money(quote.saleSavings)}</b>
            </p>
          )}
          {!!quote.discount && (
            <p>
              {quote.promo} savings <b>−{money(quote.discount)}</b>
            </p>
          )}
          {!!quote.redeemed && (
            <p>
              Loyalty credit <b>−{money(quote.redeemed)}</b>
            </p>
          )}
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
            Amount <b>{money(currentOrder!.summary.total)}</b>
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
                    setSession({ ...session!, access: undefined });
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
      {!standalone && currentOrder && !pending && (
        <div className="checkout-receipt" role="status">
          <strong>Order #{currentOrder.id.slice(0, 8)}</strong>
          <span>
            {currentOrder.status} · {money(currentOrder.summary.total)}
          </span>
          <a href="/bag">View order details</a>
        </div>
      )}
      {standalone && orders.length > 0 && (
        <>
          <h3 className="recent-orders-heading">Recent orders</h3>
          {orders.map((o) => (
            <div className="order" key={o.id}>
              <div className="order-heading">
                <strong>Order #{o.id.slice(0, 8)}</strong>
                <span>
                  {o.status} · {money(o.summary.total)}
                </span>
              </div>
              <ul className="order-products">
                {o.summary.items.map((i) => (
                  <li key={i.sku}>
                    <div>
                      <strong>{i.name}</strong>
                      <small>
                        {[i.color, i.specs?.split(" · ")[0]]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                    <span>Qty {i.quantity}</span>
                    <b>{money(i.quantity * i.cents)}</b>
                  </li>
                ))}
              </ul>
              <BuyAgain
                order={o}
                bag={bag}
                refresh={async () => {
                  setQuote(null);
                  await onUpdate();
                }}
              />
              <div className="order-services">
                <Timeline order={o} card />
                <OrderSupport id={o.id} card />
              </div>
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
