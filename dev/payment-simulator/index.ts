import { z } from "zod";
import { pool, transaction } from "../../packages/db/index.ts";
import {
  sign,
  same,
  token,
  verify,
  browserOrigin,
} from "../../packages/commerce/src/local.ts";
import { ShopError } from "../../packages/commerce/src/catalog.ts";
import { server } from "../../apps/api/src/http/server.ts";
const app = server();
async function resolve(id: string, action?: "approve" | "decline" | "delay") {
  const row = await transaction(async (db) => {
    const row = (
      await db.query(
        "SELECT * FROM simulated_sessions WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (!row) throw new ShopError(404, "Test session unavailable.");
    if (row.status !== "pending") return row;
    const now = Date.now();
    if (row.due && +row.due <= now && +row.due < +row.expires)
      row.status = "paid";
    else if (+row.expires <= now) row.status = "expired";
    else if (!row.due && action === "delay") row.due = new Date(now + 8000);
    else if (!row.due && action)
      row.status = action === "approve" ? "paid" : "declined";
    await db.query(
      "UPDATE simulated_sessions SET due=$2,status=$3 WHERE id=$1",
      [id, row.due, row.status],
    );
    return row;
  });
  if (row.status !== "pending") {
    const event = {
      id: id + "-" + row.status,
      orderId: id,
      cents: row.cents,
      currency: row.currency,
      status: row.status,
    };
    const body = JSON.stringify(event);
    const result = await fetch("http://127.0.0.1:3101/internal/payment", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature": sign(body, "PAYMENT_SECRET"),
      },
      body,
      signal: AbortSignal.timeout(3000),
    });
    if (!result.ok)
      throw new ShopError(503, "Payment stored. Confirmation will retry.");
  }
  return row.status;
}
app.post("/session", async (r) => {
  if (
    !same(
      String(r.headers["x-signature"] ?? ""),
      sign(JSON.stringify(r.body), "PAYMENT_SECRET"),
    )
  )
    throw new ShopError(403, "Invalid session signature.");
  const data = z
    .object({
      id: z.string().uuid(),
      expires: z.string().datetime(),
      cents: z.number().int().nonnegative(),
      currency: z.literal("USD"),
    })
    .parse(r.body);
  await pool.query(
    "INSERT INTO simulated_sessions(id,cents,currency,expires) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    [data.id, data.cents, data.currency, data.expires],
  );
  return {
    access: token(data.id, "payment", 16 * 60000, "PAYMENT_SECRET"),
    status: await resolve(data.id),
  };
});
app.post("/sim/action", async (r) => {
  browserOrigin(r.headers.origin);
  const { access, action } = z
    .object({
      access: z.string(),
      action: z.enum(["approve", "decline", "delay"]),
    })
    .parse(r.body);
  return {
    status: await resolve(verify(access, "payment", "PAYMENT_SECRET"), action),
  };
});
await app.listen({ host: "127.0.0.1", port: 3103 });
console.log("Payment simulator listening on 3103.");
