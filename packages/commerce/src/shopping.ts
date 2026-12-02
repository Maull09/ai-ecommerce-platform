import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool, transaction } from "../../db/index.ts";
import { ShopError } from "./catalog.ts";
import { guestRow, lines } from "./cart.ts";

export async function addresses(shopper: string) {
  return (
    await pool.query(
      "SELECT id,address,label,is_default FROM customer_addresses WHERE shopper=$1 ORDER BY is_default DESC,address",
      [shopper],
    )
  ).rows;
}
export async function saveAddress(shopper: string, input: unknown) {
  const { address } = z
    .object({ address: z.string().trim().min(5).max(400) })
    .parse(input);
  await pool.query(
    "INSERT INTO customer_addresses VALUES($1,$2,$3) ON CONFLICT(shopper,address) DO NOTHING",
    [randomUUID(), shopper, address],
  );
}
const purchased = `EXISTS (SELECT 1 FROM orders o, LATERAL jsonb_array_elements(o.summary->'items') item
  WHERE o.guest=$1 AND o.status IN ('paid','shipped','delivered','ready','collected')
  AND (item->>'product_code'=$2 OR (item->>'product_code' IS NULL AND EXISTS
    (SELECT 1 FROM variants v WHERE v.sku=item->>'sku' AND v.product_code=$2))))`;
export const reviewFilters = z.object({
  stars: z.coerce.number().int().min(1).max(5).optional(),
  sort: z.enum(["newest", "oldest", "highest", "lowest"]).default("newest"),
});
export async function reviews(
  code: string,
  customer?: string,
  input: unknown = {},
) {
  const { stars, sort } = reviewFilters.parse(input);
  const order = {
    newest: "updated DESC",
    oldest: "updated ASC",
    highest: "rating DESC,updated DESC",
    lowest: "rating ASC,updated DESC",
  }[sort];
  const summary = await pool.query(
    "SELECT count(*)::int AS count, round(avg(rating),1)::float AS average FROM product_reviews WHERE product_code=$1",
    [code],
  );
  const entries = await pool.query(
    `SELECT rating,body FROM product_reviews WHERE product_code=$1 AND ($2::int IS NULL OR rating=$2) ORDER BY ${order},shopper LIMIT 20`,
    [code, stars ?? null],
  );
  const eligible =
    customer &&
    (await pool.query("SELECT " + purchased + " AS eligible", [customer, code]))
      .rows[0].eligible;
  return {
    ...summary.rows[0],
    entries: entries.rows,
    eligible: Boolean(eligible),
  };
}
export async function rateProduct(
  shopper: string,
  code: string,
  input: unknown,
) {
  const { rating, body } = z
    .object({
      rating: z.number().int().min(1).max(5),
      body: z.string().trim().min(1).max(1200),
    })
    .parse(input);
  const written = await pool.query(
    `INSERT INTO product_reviews(shopper,product_code,rating,body)
     SELECT $1::uuid,$2,$3,$4 WHERE ${purchased} AND EXISTS
     (SELECT 1 FROM variants WHERE product_code=$2 AND published)
     ON CONFLICT(product_code,shopper) DO UPDATE SET rating=excluded.rating,body=excluded.body,updated=now()`,
    [shopper, code, rating, body],
  );
  if (!written.rowCount)
    throw new ShopError(
      403,
      "A completed purchase of this product is required.",
    );
}
export async function buyAgain(
  shopper: string,
  orderId: string,
  version: number,
) {
  return transaction(async (db) => {
    const customer = await guestRow(db, shopper);
    if (version !== customer.version)
      throw new ShopError(409, "Your bag changed. Review it and try again.");
    const order = (
      await db.query(
        "SELECT summary FROM orders WHERE id=$1 AND guest=$2 AND status IN ('paid','shipped','delivered','ready','collected')",
        [orderId, shopper],
      )
    ).rows[0];
    if (!order) throw new ShopError(404, "Completed order unavailable.");
    const quantities: Record<string, number> = {};
    for (const item of order.summary.items)
      quantities[item.sku] = item.quantity;
    const current = await lines(db, quantities, true);
    const bySku = new Map(current.map((v) => [v.sku, v]));
    const added: { sku: string; quantity: number; cents: number }[] = [];
    const unavailable: string[] = [];
    for (const item of order.summary.items) {
      const variant = bySku.get(item.sku);
      const quantity = (customer.cart[item.sku] ?? 0) + item.quantity;
      if (!variant?.published || quantity > Math.min(30, variant.available)) {
        unavailable.push(item.name + " (" + item.sku + ")");
        continue;
      }
      customer.cart[item.sku] = quantity;
      added.push({
        sku: item.sku,
        quantity: item.quantity,
        cents: variant.cents,
      });
    }
    if (added.length)
      await db.query(
        "UPDATE guests SET cart=$2,version=version+1 WHERE id=$1",
        [shopper, customer.cart],
      );
    return { added, unavailable };
  });
}
