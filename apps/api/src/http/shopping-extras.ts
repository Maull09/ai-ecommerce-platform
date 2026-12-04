import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { pool, transaction } from "../../../../packages/db/index.ts";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
import {
  account,
  shopper,
} from "../../../../packages/commerce/src/customers.ts";
import { guestRow } from "../../../../packages/commerce/src/cart.ts";
import { fulfillmentLocation } from "../../../../packages/commerce/src/delivery.ts";
import { threadSQL } from "./staff-operations.ts";
const idParam = z.object({ id: z.string().uuid() });
async function customer(req: FastifyRequest) {
  const user = await account(req.headers.cookie);
  if (!user)
    throw new ShopError(401, "Sign in through Account to save your wishlist.");
  return user.shopper;
}
const wishProducts = `SELECT v.sku,v.product_code,v.name,v.category,v.color,v.specs,v.cents,v.image,v.available`;
export function shoppingExtras(app: FastifyInstance) {
  app.get("/shop/wishlist", async (req) => {
    const owner = await customer(req);
    return {
      key: (
        await pool.query(
          "SELECT wishlist_key FROM customers WHERE shopper=$1",
          [owner],
        )
      ).rows[0].wishlist_key,
      items: (
        await pool.query(
          wishProducts +
            ",w.alert FROM wishes w JOIN shop_variants v USING(sku) WHERE shopper=$1 AND published ORDER BY name,sku",
          [owner],
        )
      ).rows,
    };
  });
  app.post("/shop/wishlist", async (req) => {
    const owner = await customer(req);
    const { sku, action } = z
      .object({
        sku: z.string().max(80),
        action: z.enum(["save", "remove", "subscribe", "unsubscribe"]),
      })
      .parse(req.body);
    await transaction(async (db) => {
      if (action === "remove") {
        await db.query("DELETE FROM wishes WHERE shopper=$1 AND sku=$2", [
          owner,
          sku,
        ]);
        return;
      }
      const v = (
        await db.query(
          "SELECT available FROM variants WHERE sku=$1 AND published FOR UPDATE",
          [sku],
        )
      ).rows[0];
      if (!v) throw new ShopError(404, "Variant unavailable.");
      if (action === "subscribe" && v.available > 0)
        throw new ShopError(409, "This variant is already in stock.");
      if (action === "save") {
        await db.query(
          "INSERT INTO wishes(shopper,sku) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [owner, sku],
        );
      } else {
        await db.query(
          "INSERT INTO wishes VALUES($1,$2,$3) ON CONFLICT(shopper,sku) DO UPDATE SET alert=excluded.alert",
          [owner, sku, action === "subscribe"],
        );
        if (action === "unsubscribe")
          await db.query(
            "DELETE FROM restock_mail WHERE shopper=$1 AND sku=$2",
            [owner, sku],
          );
      }
    });
    return { ok: true };
  });
  app.post("/shop/wishlist/sharing", async (req) => {
    const owner = await customer(req);
    const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
    return (
      await pool.query(
        "UPDATE customers SET wishlist_key=CASE WHEN $2 THEN coalesce(wishlist_key,gen_random_uuid()) END WHERE shopper=$1 RETURNING wishlist_key AS key",
        [owner, enabled],
      )
    ).rows[0];
  });
  app.get("/shop/shared-list/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const result = await pool.query(
      `SELECT COALESCE((SELECT jsonb_agg(item ORDER BY item.name,item.sku) FROM (
      ${wishProducts} FROM wishes JOIN shop_variants v USING(sku) WHERE wishes.shopper=c.shopper AND published
      ) item),'[]') AS items FROM customers c WHERE wishlist_key=$1`,
      [id],
    );
    if (!result.rowCount)
      throw new ShopError(
        404,
        "This wishlist is private or its link has expired.",
      );
    return result.rows[0].items;
  });
  app.get("/shop/orders/:id/ticket", async (req) => {
    const owner = await shopper(req.headers.cookie);
    const { id } = idParam.parse(req.params);
    const row = (
      await pool.query(
        "SELECT t.id,t.closed FROM orders o LEFT JOIN support_tickets t ON t.order_id=o.id WHERE o.id=$1 AND guest=$2",
        [id, owner],
      )
    ).rows[0];
    if (!row) throw new ShopError(404, "Order unavailable.");
    return {
      closed: row.closed,
      messages: row.id ? (await pool.query(threadSQL, [row.id])).rows : [],
    };
  });
  app.post("/shop/orders/:id/ticket", async (req) => {
    const owner = await shopper(req.headers.cookie);
    const { id } = idParam.parse(req.params);
    const { body } = z
      .object({ body: z.string().trim().min(1).max(2000) })
      .parse(req.body);
    await transaction(async (db) => {
      const ticket = await db.query(
        `INSERT INTO support_tickets(order_id) SELECT id FROM orders WHERE id=$1 AND guest=$2
        ON CONFLICT(order_id) DO UPDATE SET closed=false,updated=now() RETURNING id`,
        [id, owner],
      );
      if (!ticket.rowCount) throw new ShopError(404, "Order unavailable.");
      await db.query("INSERT INTO ticket_messages(ticket,body) VALUES($1,$2)", [
        ticket.rows[0].id,
        body,
      ]);
    });
    return { ok: true };
  });
  app.get(
    "/shop/bundles",
    async () =>
      (
        await pool.query(`SELECT b.code,b.name,
    jsonb_agg(jsonb_build_object('name',v.name,'sku',v.sku,'quantity',i.quantity,'specs',v.specs,'image',v.image,'product_code',v.product_code) ORDER BY v.name) AS items,
    sum(v.regular_cents*i.quantity)::int AS regular_cents,sum(v.cents*i.quantity)::int AS cents,(bool_and(v.trailhead>=i.quantity) OR bool_and(v.available-v.trailhead>=i.quantity)) AS available
    FROM bundles b JOIN bundle_items i ON i.bundle=b.code JOIN shop_variants v USING(sku)
    GROUP BY b.code HAVING bool_and(v.published) ORDER BY b.name`)
      ).rows,
  );
  app.post("/shop/bundles/:code/add", async (req) => {
    const owner = await shopper(req.headers.cookie);
    const { version } = z
      .object({ version: z.number().int().nonnegative() })
      .parse(req.body);
    const { code } = z.object({ code: z.string().max(80) }).parse(req.params);
    return transaction(async (db) => {
      const guest = await guestRow(db, owner);
      if (version !== guest.version)
        throw new ShopError(
          409,
          "Your bag changed. Refresh it before adding a kit.",
        );
      const items = (
        await db.query(
          "SELECT v.sku,v.available,v.trailhead,v.published,i.quantity FROM bundle_items i JOIN variants v USING(sku) WHERE bundle=$1 ORDER BY sku FOR SHARE OF v",
          [code],
        )
      ).rows;
      if (!items.length) throw new ShopError(404, "Kit unavailable.");
      for (const item of items) {
        const qty = (guest.cart[item.sku] ?? 0) + item.quantity;
        if (!item.published || qty > Math.min(item.available, 30))
          throw new ShopError(409, "Not enough stock for the complete kit.");
        guest.cart[item.sku] = qty;
      }
      if (
        !fulfillmentLocation(
          items.map((i) => ({
            available: i.available,
            trailhead: i.trailhead,
            quantity: guest.cart[i.sku],
          })),
        )
      )
        throw new ShopError(409, "No single location has the complete kit.");
      await db.query(
        "UPDATE guests SET cart=$2,version=version+1 WHERE id=$1",
        [owner, guest.cart],
      );
      return { ok: true };
    });
  });
}
