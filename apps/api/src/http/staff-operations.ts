import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, transaction } from "../../../../packages/db/index.ts";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
import { staff } from "./staff-access.ts";
export const threadSQL = `SELECT staff,body,created FROM ticket_messages WHERE ticket=$1 ORDER BY id`;
const idParam = z.object({ id: z.string().uuid() });
export function operationsRoutes(app: FastifyInstance) {
  app.get("/shop/staff/gift-slip/:id", async (req) => {
    await staff(req, "fulfillment");
    const { id } = idParam.parse(req.params);
    const row = (
      await pool.query(
        "SELECT summary FROM orders WHERE id=$1 AND (summary->>'giftFee')::int>0",
        [id],
      )
    ).rows[0];
    if (!row) throw new ShopError(404, "Gift slip unavailable.");
    return {
      id,
      message: row.summary.giftMessage,
      items: row.summary.items.map(
        (i: { name: string; sku: string; quantity: number }) => ({
          name: i.name,
          sku: i.sku,
          quantity: i.quantity,
        }),
      ),
    };
  });
  app.get("/shop/staff/work", async (req) => {
    await staff(req, "fulfillment");
    const { owner } = z
      .object({ owner: z.string().max(60).default("") })
      .parse(req.query);
    const work = await pool.query(
      `SELECT w.*, o.summary->'items' AS items, (o.summary->>'total')::int AS total,
              o.delivery->>'shipping' AS shipping
         FROM staff_work w JOIN orders o ON o.id=w.order_id
        WHERE $1='' OR w.assignee=$1 ORDER BY w.since,w.kind,w.id LIMIT 100`,
      [owner],
    );
    const people = await pool.query(
      "SELECT login FROM staff_accounts WHERE role IN ('manager','fulfillment') ORDER BY login",
    );
    return { work: work.rows, people: people.rows };
  });
  app.post("/shop/staff/assign", async (req) => {
    const actor = await staff(req, "fulfillment");
    const { kind, id, owner } = z
      .object({
        kind: z.enum(["order", "ticket"]),
        id: z.string().uuid(),
        owner: z.string().max(60).nullable(),
      })
      .parse(req.body);
    await transaction(async (db) => {
      if (
        owner &&
        !(
          await db.query(
            "SELECT 1 FROM staff_accounts WHERE login=$1 AND role IN ('manager','fulfillment')",
            [owner],
          )
        ).rowCount
      )
        throw new ShopError(400, "Choose a fulfillment team member.");
      await db.query("SELECT set_config('fieldwork.actor',$1,true)", [
        actor.login,
      ]);
      const changed = await db.query(
        kind === "order"
          ? "UPDATE orders SET assignee=$2 WHERE id=$1 AND status IN ('paid','ready','shipped','exception')"
          : "UPDATE support_tickets SET assignee=$2 WHERE id=$1 AND NOT closed",
        [id, owner],
      );
      if (!changed.rowCount)
        throw new ShopError(409, "This task is no longer open.");
    });
    return { ok: true };
  });
  app.get("/shop/staff/ticket/:id", async (req) => {
    await staff(req, "fulfillment");
    return (await pool.query(threadSQL, [idParam.parse(req.params).id])).rows;
  });
  app.post("/shop/staff/ticket/:id", async (req) => {
    const actor = await staff(req, "fulfillment");
    const { id } = idParam.parse(req.params);
    const { body, close } = z
      .object({ body: z.string().trim().min(1).max(2000), close: z.boolean() })
      .parse(req.body);
    await transaction(async (db) => {
      const changed = await db.query(
        "UPDATE support_tickets SET closed=$2,updated=now() WHERE id=$1 AND NOT closed",
        [id, close],
      );
      if (!changed.rowCount)
        throw new ShopError(409, "This ticket is already closed.");
      await db.query(
        "INSERT INTO ticket_messages(ticket,staff,body) VALUES($1,$2,$3)",
        [id, actor.login, body],
      );
    });
    return { ok: true };
  });
  app.get("/shop/staff/audit", async (req) => {
    await staff(req, "manager");
    const { subject } = z
      .object({ subject: z.string().trim().max(80).default("") })
      .parse(req.query);
    return (
      await pool.query(
        "SELECT * FROM staff_audit WHERE $1='' OR starts_with(subject,$1) ORDER BY id DESC LIMIT 100",
        [subject],
      )
    ).rows;
  });
}
