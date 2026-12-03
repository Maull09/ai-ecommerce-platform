import type { PoolClient } from "pg";
import { pickupLocations } from "./delivery.ts";
import { randomUUID } from "node:crypto";
import { pool, transaction } from "../../db/index.ts";
import { guestRow, lines, priceBag } from "./cart.ts";
import { ShopError } from "./catalog.ts";
async function restoreStock(
  db: PoolClient,
  summary: { location?: string; items: { sku: string; quantity: number }[] },
) {
  for (const line of summary.items)
    await db.query(
      "UPDATE variants SET available=available+$2,trailhead=trailhead+CASE WHEN $3 THEN $2 ELSE 0 END WHERE sku=$1",
      [line.sku, line.quantity, summary.location === pickupLocations[1]],
    );
}
export async function checkout(guest: string, id: string) {
  return transaction(async (db) => {
    const customer = await guestRow(db, guest);
    const existing = await db.query(
      "SELECT id,status,summary,expires FROM orders WHERE id=$1 AND guest=$2",
      [id, guest],
    );
    if (existing.rowCount) return existing.rows[0];
    const q = (
      await db.query(
        "SELECT * FROM quotes WHERE guest=$1 AND id=$2 AND expires>now()",
        [guest, id],
      )
    ).rows[0];
    if (!q || q.version !== customer.version)
      throw new ShopError(409, "Request a fresh quote for this bag.");
    // Take the shopper's points lock before inventory, as settlement and refunds do.
    if (q.delivery.points)
      await db.query(
        "SELECT shopper FROM customers WHERE shopper=$1 FOR UPDATE",
        [guest],
      );
    const items = await lines(db, customer.cart, true);
    const summary = await priceBag(db, guest, items, q.delivery);
    if (
      items.some((p) => !p.published || p.available < p.quantity) ||
      summary.total !== q.summary.total ||
      summary.discount !== (q.summary.discount ?? 0) ||
      summary.redeemed !== (q.summary.redeemed ?? 0) ||
      items.some(
        (i) =>
          i.release_date !==
          (q.summary.items.find((p: { sku: string }) => p.sku === i.sku)
            ?.release_date ?? null),
      ) ||
      items.some(
        (p) =>
          q.summary.items.find((v: { sku: string }) => v.sku === p.sku)
            ?.cents !== p.cents,
      )
    )
      throw new ShopError(409, "Price or stock changed. Review a new quote.");
    if (summary.redeemed)
      await db.query("UPDATE customers SET points=points-$2 WHERE shopper=$1", [
        guest,
        summary.redeemed,
      ]);
    for (const item of items)
      await db.query(
        "UPDATE variants SET available=available-$2,trailhead=trailhead-CASE WHEN $3 THEN $2 ELSE 0 END WHERE sku=$1",
        [item.sku, item.quantity, summary.location === pickupLocations[1]],
      );
    const { rows } = await db.query(
      "INSERT INTO orders(id,guest,summary,delivery,status,track_key,expires) VALUES($1,$2,$3,$4,'pending',$5,now()+interval '15 minutes') RETURNING id,status,summary,expires",
      [id, guest, summary, q.delivery, randomUUID()],
    );
    await db.query(
      "UPDATE guests SET cart='{}',delivery=delivery-'points'-'promo'-'gift'-'giftMessage',version=version+1 WHERE id=$1",
      [guest],
    );
    return rows[0];
  });
}
export async function orders(guest: string, before?: string) {
  return (
    await pool.query(
      `SELECT id,summary,status,tracking,carrier,created,${timelineSQL} FROM orders WHERE guest=$1
       AND ($2::uuid IS NULL OR (created,id)<(SELECT created,id FROM orders WHERE guest=$1 AND id=$2))
       ORDER BY created DESC,id DESC LIMIT 30`,
      [guest, before ?? null],
    )
  ).rows;
}
export type PaymentEvent = {
  id: string;
  orderId: string;
  status: "paid" | "declined" | "expired";
  cents: number;
  currency: string;
};
export async function settle(event: PaymentEvent) {
  await transaction(async (db) => {
    const order = (
      await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [
        event.orderId,
      ])
    ).rows[0];
    if (!order) throw new ShopError(404, "Order not found.");
    if (
      order.summary.total !== event.cents ||
      order.summary.currency !== event.currency
    )
      throw new ShopError(409, "Payment amount mismatch.");
    const inserted = await db.query(
      "INSERT INTO payment_events VALUES($1) ON CONFLICT DO NOTHING",
      [event.id],
    );
    if (!inserted.rowCount) return;
    if (order.status !== "pending") {
      if (
        event.status === "paid" &&
        ["declined", "expired"].includes(order.status)
      )
        await db.query("UPDATE orders SET status='exception' WHERE id=$1", [
          order.id,
        ]);
      return;
    }
    if (event.status === "paid") {
      const award = earned(order.summary);
      if (
        (
          await db.query(
            "UPDATE customers SET points=points+$2 WHERE shopper=$1",
            [order.guest, award],
          )
        ).rowCount
      )
        await db.query("UPDATE orders SET earned_points=$2 WHERE id=$1", [
          order.id,
          award,
        ]);
      await db.query("INSERT INTO outbox(order_id,kind) VALUES($1,'receipt')", [
        order.id,
      ]);
      await db.query(
        "INSERT INTO metrics(event) VALUES('purchase') ON CONFLICT(day,event) DO UPDATE SET count=metrics.count+1",
      );
    } else {
      if (order.summary.redeemed)
        await db.query(
          "UPDATE customers SET points=points+$2 WHERE shopper=$1",
          [order.guest, order.summary.redeemed],
        );
      await restoreStock(db, order.summary);
    }
    await db.query("UPDATE orders SET status=$2 WHERE id=$1", [
      order.id,
      event.status,
    ]);
  });
}
function earned(s: { subtotal: number; discount?: number; redeemed?: number }) {
  return Math.floor((s.subtotal - (s.discount ?? 0) - (s.redeemed ?? 0)) / 100);
}
export const timelineSQL =
  "COALESCE((SELECT jsonb_agg(jsonb_build_object('status',e.status,'at',e.at) ORDER BY e.at) FROM order_events e WHERE e.order_id=orders.id),'[]') AS timeline";
export async function progressOrder(
  id: string,
  next: "ready" | "collected" | "delivered" | "refunded",
  actor?: string,
) {
  await transaction(async (db) => {
    if (actor)
      await db.query("SELECT set_config('fieldwork.actor',$1,true)", [actor]);
    const o = (
      await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (!o) throw new ShopError(404, "Order unavailable.");
    if (o.status === next) return;
    const pickup = o.delivery.shipping === "pickup";
    const allowed =
      next === "refunded"
        ? ["paid", "ready", "shipped", "delivered", "collected"].includes(
            o.status,
          )
        : next === "ready"
          ? pickup && o.status === "paid"
          : next === "collected"
            ? pickup && o.status === "ready"
            : !pickup && o.status === "shipped";
    if (!allowed)
      throw new ShopError(409, "This order cannot move to that status.");
    if (
      next === "ready" &&
      o.summary.items.some(
        (i: { release_date?: string }) =>
          i.release_date &&
          i.release_date > new Date().toISOString().slice(0, 10),
      )
    )
      throw new ShopError(409, "Preorder release is still pending.");
    if (next === "refunded") {
      await db.query("UPDATE customers SET points=points+$2 WHERE shopper=$1", [
        o.guest,
        (o.summary.redeemed ?? 0) - o.earned_points,
      ]);
      if (["paid", "ready"].includes(o.status))
        await restoreStock(db, o.summary);
    }
    await db.query("UPDATE orders SET status=$2 WHERE id=$1", [id, next]);
    if (next === "ready")
      await db.query(
        "INSERT INTO outbox(order_id,kind) VALUES($1,'pickup') ON CONFLICT DO NOTHING",
        [id],
      );
  });
}
export async function ship(
  id: string,
  carrier: string,
  tracking: string,
  actor?: string,
) {
  await transaction(async (db) => {
    if (actor)
      await db.query("SELECT set_config('fieldwork.actor',$1,true)", [actor]);
    const done = await db.query(
      "UPDATE orders SET status='shipped',carrier=$2,tracking=$3 WHERE id=$1 AND status='paid' AND delivery->>'shipping'<>'pickup' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(summary->'items') i WHERE (i->>'release_date')::date>CURRENT_DATE)",
      [id, carrier, tracking],
    );
    if (!done.rowCount) throw new ShopError(409, "Only paid orders can ship.");
    await db.query("INSERT INTO outbox(order_id,kind) VALUES($1,'shipment')", [
      id,
    ]);
  });
}
