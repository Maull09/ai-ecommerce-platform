import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { hashPassword } from "../../packages/commerce/src/account-settings.ts";
import { lines, totals } from "../../packages/commerce/src/cart.ts";
import { estimate, pickupLocations } from "../../packages/commerce/src/delivery.ts";
import { questions, shoppers, type DemoOrder } from "./fixtures.ts";

const hour = 3_600_000;
const day = 24 * hour;

async function seedOrder(
  db: PoolClient, shopper: string, email: string, address: string, order: DemoOrder,
) {
  const id = randomUUID();
  const created = new Date(Date.now() - order.daysAgo * day - hour);
  const pickup = order.status === "collected" || order.status === "ready";
  const delivery = {
    email, address: pickup ? "" : address, shipping: pickup ? "pickup" : "standard",
    zone: "local", ...(pickup && { pickup: pickupLocations[1] }),
  };
  const items = await lines(db, order.items);
  if (items.length !== Object.keys(order.items).length)
    throw new Error("Missing demo order SKU for " + email);
  const summary = {
    ...totals(items, delivery.shipping),
    estimate: estimate(delivery, undefined, created), promo: "", shipping: delivery.shipping,
  };
  const points = Math.floor(summary.subtotal / 100);
  await db.query(
    "INSERT INTO quotes(id,guest,version,summary,delivery,expires) VALUES($1,$2,0,$3,$4,$5)",
    [id, shopper, summary, delivery, new Date(+created + 10 * 60_000)],
  );
  const shipped = ["shipped", "delivered"].includes(order.status);
  await db.query(
    `INSERT INTO orders(id,guest,summary,delivery,status,track_key,created,expires,earned_points,carrier,tracking)
     VALUES($1,$2,$3,$4,$5,gen_random_uuid(),$6,$7,$8,$9,$10)`,
    [id, shopper, summary, delivery, order.status, created, new Date(+created + 15 * 60_000),
      points, shipped ? "Demo Trail Post" : null, shipped ? "DEMO-" + id.slice(0, 8) : null],
  );
  await db.query("UPDATE customers SET points=points+$2 WHERE shopper=$1", [shopper, points]);

  // The status trigger already created the last event. Give the whole history its original dates.
  const stages: [string, number][] = [["pending", 0], ["paid", 5 * 60_000]];
  if (shipped) stages.push(["shipped", day]);
  if (pickup) stages.push(["ready", day]);
  if (order.status === "delivered") stages.push(["delivered", 3 * day]);
  if (order.status === "collected") stages.push(["collected", day + hour]);
  for (const [status, offset] of stages) {
    await db.query(
      `INSERT INTO order_events(order_id,status,at) VALUES($1,$2,$3)
       ON CONFLICT(order_id,status) DO UPDATE SET at=excluded.at`,
      [id, status, new Date(+created + offset)],
    );
  }
  if (order.review) {
    const { sku, stars, body } = order.review;
    if (!order.items[sku]) throw new Error("Review needs a purchased SKU: " + sku);
    await db.query(
      `INSERT INTO product_reviews(product_code,shopper,rating,body,updated)
       SELECT product_code,$2,$3,$4,$5 FROM variants WHERE sku=$1`,
      [sku, shopper, stars, body, new Date(+created + stages.at(-1)![1] + hour)],
    );
  }
}

// Called inside the migration transaction and advisory lock, including on repeat runs.
export async function seedDemo(db: PoolClient) {
  const marker = await db.query(
    "INSERT INTO migrations(name) VALUES('demo:outdoor-shoppers-v1') ON CONFLICT DO NOTHING",
  );
  if (!marker.rowCount) return "Demo shoppers already loaded.";
  let added = 0;
  for (const profile of shoppers) {
    const email = profile.name + "@fieldwork.example.test";
    if ((await db.query("SELECT 1 FROM customers WHERE email=$1", [email])).rowCount)
      continue;
    const shopper = randomUUID();
    await db.query("INSERT INTO guests(id,cart) VALUES($1,$2)", [shopper, profile.cart ?? {}]);
    await db.query(
      "INSERT INTO customers(shopper,email,password_hash,verified) VALUES($1,$2,$3,$4)",
      [shopper, email, await hashPassword("Fieldwork-Demo-Only"), profile.verified ?? true],
    );
    await db.query(
      "INSERT INTO customer_addresses(id,shopper,address,label,is_default) VALUES(gen_random_uuid(),$1,$2,'Home',true)",
      [shopper, profile.address],
    );
    if (profile.secondAddress)
      await db.query(
        "INSERT INTO customer_addresses(id,shopper,address,label) VALUES(gen_random_uuid(),$1,$2,'Workshop')",
        [shopper, profile.secondAddress],
      );
    for (const order of profile.orders) await seedOrder(db, shopper, email, profile.address, order);
    if (profile.handoff)
      await db.query("INSERT INTO handoffs(guest,excerpt,reply) VALUES($1,$2,$3)", [
        shopper, profile.handoff.question, profile.handoff.reply ?? null,
      ]);
    added++;
  }
  for (const [sku, question, answer] of questions)
    await db.query("INSERT INTO product_questions(sku,question,answer) VALUES($1,$2,$3)", [sku, question, answer]);
  return `Loaded ${added} fictional shopper profiles.`;
}
