import { randomUUID } from "node:crypto";
import { pool, transaction } from "../../db/index.ts";
import { guestRow, lines, totals } from "./cart.ts";
import { ShopError } from "./catalog.ts";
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
    const items = await lines(db, customer.cart, true);
    const summary = totals(items, q.delivery.shipping);
    if (
      items.some((p) => !p.published || p.available < p.quantity) ||
      summary.total !== q.summary.total ||
      items.some(
        (p) =>
          q.summary.items.find((v: { sku: string }) => v.sku === p.sku)
            ?.cents !== p.cents,
      )
    )
      throw new ShopError(409, "Price or stock changed. Review a new quote.");
    for (const item of items)
      await db.query(
        "UPDATE variants SET available=available-$2 WHERE sku=$1",
        [item.sku, item.quantity],
      );
    const { rows } = await db.query(
      "INSERT INTO orders(id,guest,summary,delivery,status,track_key,expires) VALUES($1,$2,$3,$4,'pending',$5,now()+interval '15 minutes') RETURNING id,status,summary,expires",
      [id, guest, summary, q.delivery, randomUUID()],
    );
    await db.query(
      "UPDATE guests SET cart='{}',version=version+1 WHERE id=$1",
      [guest],
    );
    return rows[0];
  });
}
export async function orders(guest: string, before?: string) {
  return (
    await pool.query(
      `SELECT id,summary,status,tracking,carrier,created FROM orders WHERE guest=$1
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
      await db.query("INSERT INTO outbox(order_id,kind) VALUES($1,'receipt')", [
        order.id,
      ]);
      await db.query(
        "INSERT INTO metrics(event) VALUES('purchase') ON CONFLICT(day,event) DO UPDATE SET count=metrics.count+1",
      );
    } else {
      for (const line of order.summary.items)
        await db.query(
          "UPDATE variants SET available=available+$2 WHERE sku=$1",
          [line.sku, line.quantity],
        );
    }
    await db.query("UPDATE orders SET status=$2 WHERE id=$1", [
      order.id,
      event.status,
    ]);
  });
}
export async function ship(id: string, carrier: string, tracking: string) {
  await transaction(async (db) => {
    const done = await db.query(
      "UPDATE orders SET status='shipped',carrier=$2,tracking=$3 WHERE id=$1 AND status='paid'",
      [id, carrier, tracking],
    );
    if (!done.rowCount) throw new ShopError(409, "Only paid orders can ship.");
    await db.query("INSERT INTO outbox(order_id,kind) VALUES($1,'shipment')", [
      id,
    ]);
  });
}
