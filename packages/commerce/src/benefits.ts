import type { PoolClient } from "pg";
import { ShopError } from "./catalog.ts";
import type { Preferences } from "./delivery.ts";
export async function benefits(
  db: PoolClient,
  guest: string,
  subtotal: number,
  p: Preferences,
) {
  let discount = 0;
  if (p.promo) {
    const promotion = (
      await db.query(
        "SELECT percent FROM promotions WHERE code=$1 AND active",
        [p.promo],
      )
    ).rows[0];
    if (!promotion)
      throw new ShopError(409, "That promotion code is unavailable.");
    discount = Math.round((subtotal * promotion.percent) / 100);
  }
  const redeemed = p.points ?? 0;
  if (redeemed) {
    const customer = (
      await db.query(
        "SELECT points FROM customers WHERE shopper=$1 FOR UPDATE",
        [guest],
      )
    ).rows[0];
    if (
      !customer ||
      customer.points < redeemed ||
      redeemed > subtotal - discount
    )
      throw new ShopError(
        409,
        "Reduce the points to match your balance and merchandise total.",
      );
  }
  return { discount, redeemed };
}
