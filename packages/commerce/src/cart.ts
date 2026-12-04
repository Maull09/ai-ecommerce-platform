import type { PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool, transaction } from "../../db/index.ts";
import { ShopError } from "./catalog.ts";
import { benefits } from "./benefits.ts";
import { estimate, pickupLocations, fulfillmentLocation } from "./delivery.ts";
export const cartChange = z.object({
  sku: z.string().min(1).max(100),
  quantity: z.number().int().min(0).max(30),
  version: z.number().int().nonnegative(),
  requestId: z.string().uuid(),
});
export const deliveryInput = z
  .object({
    email: z.string().email().max(250),
    address: z.string().trim().max(400).default(""),
    shipping: z.enum(["standard", "express", "pickup"]),
    zone: z.enum(["local", "regional"]).default("local"),
    pickup: z.enum(pickupLocations).optional(),
    gift: z.boolean().default(false),
    giftMessage: z.string().trim().max(400).optional(),
    promo: z
      .string()
      .trim()
      .max(40)
      .transform((v) => v.toUpperCase())
      .optional(),
    points: z.coerce.number().int().min(0).max(10000000).optional(),
  })
  .refine((v) => v.shipping === "pickup" || v.address.length >= 5, {
    message: "Enter a delivery address.",
  })
  .refine((v) => v.shipping !== "pickup" || Boolean(v.pickup), {
    message: "Choose a pickup location.",
  });
export async function guestRow(db: PoolClient, guest: string) {
  const { rows } = await db.query(
    "SELECT * FROM guests WHERE id=$1 FOR UPDATE",
    [guest],
  );
  if (!rows[0]) throw new ShopError(401, "Open the shop to start a session.");
  return rows[0];
}
export type Line = {
  sku: string;
  name: string;
  color: string;
  specs: string;
  image: string;
  cents: number;
  quantity: number;
  regular_cents?: number;
  available: number;
  published: boolean;
  trailhead: number;
  release_date?: string | null;
};
export async function lines(
  db: PoolClient,
  cart: Record<string, number>,
  lock = false,
): Promise<Line[]> {
  if (lock)
    await db.query(
      "SELECT sku FROM variants WHERE sku=ANY($1) ORDER BY sku FOR UPDATE",
      [Object.keys(cart)],
    );
  const { rows } = await db.query(
    "SELECT *,release_date::text AS release_date FROM shop_variants WHERE sku=ANY($1) ORDER BY sku",
    [Object.keys(cart)],
  );
  return rows.map((row) => ({ ...row, quantity: cart[row.sku] }));
}
export function totals(
  items: Line[],
  shipping: string,
  discount = 0,
  redeemed = 0,
) {
  const subtotal = items.reduce((sum, p) => sum + p.cents * p.quantity, 0);
  const freight =
    shipping === "pickup"
      ? 0
      : shipping === "express"
        ? 1200
        : subtotal >= 7500
          ? 0
          : 500;
  const tax = Math.round((subtotal - discount) * 0.05);
  return {
    items: items.map(({ available, published, ...line }) => line),
    subtotal,
    saleSavings: items.reduce(
      (sum, p) => sum + ((p.regular_cents ?? p.cents) - p.cents) * p.quantity,
      0,
    ),
    freight,
    tax,
    discount,
    redeemed,
    total: subtotal - discount - redeemed + freight + tax,
    currency: "USD",
  };
}
export async function cart(guest: string) {
  return transaction(async (db) => {
    const customer = await guestRow(db, guest);
    const profile = (
      await db.query(
        "SELECT c.email,coalesce(c.display_name,split_part(c.email,'@',1)) AS profile_name,c.points,a.address FROM customers c LEFT JOIN customer_addresses a ON a.shopper=c.shopper AND a.is_default WHERE c.shopper=$1",
        [guest],
      )
    ).rows[0];
    return {
      profileName: profile?.profile_name ?? null,
      points: profile?.points ?? 0,
      defaultDelivery: profile?.address
        ? {
            email: profile.email,
            address: profile.address,
            shipping: "standard",
          }
        : null,
      version: customer.version,
      items: await lines(db, customer.cart),
      delivery: customer.delivery,
    };
  });
}
export async function setItem(
  guest: string,
  input: z.infer<typeof cartChange>,
) {
  const data = cartChange.parse(input);
  return transaction(async (db) => {
    const customer = await guestRow(db, guest);
    const previous = await db.query(
      "SELECT cart FROM cart_requests WHERE guest=$1 AND request=$2",
      [guest, data.requestId],
    );
    if (previous.rowCount) return previous.rows[0].cart;
    if (customer.version !== data.version)
      throw new ShopError(409, "Your bag changed. Review it and try again.");
    const previousQuantity = customer.cart[data.sku] ?? 0;
    if (data.quantity) {
      const variant = await db.query(
        "SELECT available FROM variants WHERE sku=$1 AND published",
        [data.sku],
      );
      if (!variant.rowCount || variant.rows[0].available < data.quantity)
        throw new ShopError(409, "That quantity is unavailable.");
      customer.cart[data.sku] = data.quantity;
    } else delete customer.cart[data.sku];
    if (data.quantity > previousQuantity) {
      await db.query(
        "INSERT INTO metrics(event) VALUES('cart_addition') ON CONFLICT(day,event) DO UPDATE SET count=metrics.count+1",
      );
    }
    await db.query("UPDATE guests SET cart=$2,version=version+1 WHERE id=$1", [
      guest,
      customer.cart,
    ]);
    const result = {
      version: customer.version + 1,
      items: await lines(db, customer.cart),
    };
    await db.query("INSERT INTO cart_requests VALUES($1,$2,$3)", [
      guest,
      data.requestId,
      result,
    ]);
    return result;
  });
}
export async function saveDelivery(guest: string, data: unknown) {
  const delivery = deliveryInput.parse(data);
  await pool.query(
    "UPDATE guests SET delivery=$2,version=version+1 WHERE id=$1",
    [guest, delivery],
  );
}
export async function priceBag(
  db: PoolClient,
  guest: string,
  items: Line[],
  delivery: z.infer<typeof deliveryInput>,
) {
  const subtotal = items.reduce((sum, p) => sum + p.quantity * p.cents, 0);
  const { discount, redeemed } = await benefits(db, guest, subtotal, delivery);
  const release = items
    .map((i) => i.release_date ?? "")
    .sort()
    .pop();
  const location = fulfillmentLocation(
    items,
    delivery.shipping === "pickup" ? delivery.pickup : undefined,
  );
  if (!location)
    throw new ShopError(
      409,
      "No single fulfillment location has enough stock for this bag.",
    );
  const amounts = totals(items, delivery.shipping, discount, redeemed);
  const giftFee = delivery.gift ? 400 : 0;
  return {
    ...amounts,
    total: amounts.total + giftFee,
    location,
    giftFee,
    giftMessage: delivery.gift ? (delivery.giftMessage ?? "") : undefined,
    estimate: estimate(delivery, release),
    promo: delivery.promo ?? "",
    shipping: delivery.shipping,
  };
}
export async function quote(guest: string) {
  return transaction(async (db) => {
    const customer = await guestRow(db, guest);
    if (!customer.delivery)
      throw new ShopError(409, "Enter delivery details in the checkout form.");
    const items = await lines(db, customer.cart);
    if (!items.length) throw new ShopError(409, "Your bag is empty.");
    if (items.some((p) => !p.published || p.quantity > p.available))
      throw new ShopError(409, "An item is unavailable. Update your bag.");
    const summary = await priceBag(db, guest, items, customer.delivery);
    const id = randomUUID();
    const { rows } = await db.query(
      "INSERT INTO quotes VALUES($1,$2,$3,$4,$5,now()+interval '10 minutes') RETURNING expires",
      [id, guest, customer.version, summary, customer.delivery],
    );
    return { id, ...summary, expires: rows[0].expires };
  });
}
