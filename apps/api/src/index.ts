import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { FastifyRequest } from "fastify";
import { shopper } from "../../../packages/commerce/src/customers.ts";
import { shoppingExtras } from "./http/shopping-extras.ts";
import { shopperRoutes } from "./http/shopper.ts";
import { pool } from "../../../packages/db/index.ts";
import {
  cart,
  setItem,
  cartChange,
  saveDelivery,
  quote,
} from "../../../packages/commerce/src/cart.ts";
import {
  checkout,
  orders,
  settle,
  timelineSQL,
} from "../../../packages/commerce/src/orders.ts";
import {
  featuredGear,
  filters,
  search,
  metric,
  ShopError,
} from "../../../packages/commerce/src/catalog.ts";
import {
  browserOrigin,
  cookie,
  verify,
  token,
  paymentSession,
  same,
  sign,
} from "../../../packages/commerce/src/local.ts";
import {
  semanticSearch,
  correction,
} from "../../../packages/commerce/src/discovery.ts";
import { server } from "./http/server.ts";
import { staffRoutes } from "./http/staff.ts";
import { mountMcp } from "./mcp/index.ts";
const app = server();
function guest(r: FastifyRequest) {
  return shopper(r.headers.cookie);
}
app.addHook("preHandler", async (r) => {
  if (r.method === "POST" && r.url.startsWith("/shop/"))
    browserOrigin(r.headers.origin);
});
app.post("/shop/session", async (req, reply) => {
  let id: string;
  try {
    id = verify(cookie(req.headers.cookie), "guest");
  } catch {
    id = randomUUID();
  }
  await pool.query("INSERT INTO guests(id) VALUES($1) ON CONFLICT DO NOTHING", [
    id,
  ]);
  reply.header(
    "Set-Cookie",
    "fw_guest=" +
      token(id, "guest", 30 * 86400000) +
      "; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000",
  );
  return { ok: true };
});
app.get("/shop/featured", featuredGear);
app.get("/shop/products", async (r) => {
  const { after } = z
    .object({ after: z.string().max(80).optional() })
    .parse(r.query);
  return search(filters.parse(r.query), after);
});
app.get("/shop/semantic", async (r) => semanticSearch(filters.parse(r.query)));
app.get("/shop/correction", async (r) => ({
  suggestion: await correction(
    z.object({ query: z.string().min(1).max(160) }).parse(r.query).query,
  ),
}));
app.get("/shop/categories", async () =>
  (
    await pool.query(
      "SELECT DISTINCT category FROM variants WHERE published ORDER BY category",
    )
  ).rows.map((row) => row.category),
);
app.get("/shop/product/:code", async (r) => {
  const { code } = z.object({ code: z.string().max(80) }).parse(r.params);
  return (
    await pool.query(
      "SELECT v.*,v.release_date::text AS release_date,f.torso_min_cm,f.torso_max_cm FROM catalog_variants v LEFT JOIN fit_guides f USING(sku) WHERE published AND product_code=$1 ORDER BY cents,sku",
      [code],
    )
  ).rows;
});
app.get("/shop/cart", async (r) => cart(await guest(r)));
app.post("/shop/cart", async (r) =>
  setItem(await guest(r), cartChange.parse(r.body)),
);
app.post("/shop/metric", async (r) => {
  await guest(r);
  const { event } = z
    .object({ event: z.enum(["assistant_product_click"]) })
    .parse(r.body);
  await metric(event);
  return { ok: true };
});
app.post("/shop/delivery", async (r) => {
  await saveDelivery(await guest(r), r.body);
  return { ok: true };
});
app.post("/shop/quote", async (r) => quote(await guest(r)));
app.post("/shop/checkout", async (r) => {
  const id = z.object({ quoteId: z.string().uuid() }).parse(r.body).quoteId;
  const order = await checkout(await guest(r), id);
  return {
    id,
    status: order.status,
    ...(order.status === "pending" ? await paymentSession(order as any) : {}),
  };
});
app.get("/shop/orders", async (r) => {
  const { before } = z
    .object({ before: z.string().uuid().optional() })
    .parse(r.query);
  return orders(await guest(r), before);
});
app.get("/shop/track/:key", async (r) => {
  const { key } = z.object({ key: z.string().uuid() }).parse(r.params);
  const order = (
    await pool.query(
      `SELECT id,summary,status,carrier,tracking,${timelineSQL} FROM orders WHERE track_key=$1`,
      [key],
    )
  ).rows[0];
  if (!order) throw new ShopError(404, "Tracking link unavailable.");
  return order;
});
app.post("/internal/payment", async (r) => {
  if (
    !same(
      String(r.headers["x-signature"] ?? ""),
      sign(JSON.stringify(r.body), "PAYMENT_SECRET"),
    )
  )
    throw new ShopError(403, "Invalid payment signature.");
  const event = z
    .object({
      id: z.string().max(120),
      orderId: z.string().uuid(),
      status: z.enum(["paid", "declined", "expired"]),
      cents: z.number().int().nonnegative(),
      currency: z.literal("USD"),
    })
    .parse(r.body);
  await settle(event);
  return { ok: true };
});
shopperRoutes(app);
shoppingExtras(app);
staffRoutes(app);
mountMcp(app);
const address = await app.listen({
  host: "127.0.0.1",
  port: Number(process.env.API_PORT ?? 3101),
});
console.log("Commerce API and MCP listening at", address);
