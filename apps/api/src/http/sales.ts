import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pool, transaction } from "../../../../packages/db/index.ts";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
import { staff } from "./staff-access.ts";
export function saleRoutes(app: FastifyInstance) {
  app.get("/shop/staff/sales", async (req) => {
    await staff(req, "catalog");
    return (
      await pool.query(`SELECT s.*,v.name,CASE WHEN cancelled THEN 'Cancelled' WHEN ends_at<=now() THEN 'Ended'
      WHEN starts_at>now() THEN 'Scheduled' ELSE 'Live' END AS status
      FROM sale_offers s JOIN variants v USING(sku) ORDER BY cancelled, (ends_at<=now()) NULLS FIRST,starts_at DESC LIMIT 250`)
    ).rows;
  });
  app.post("/shop/staff/sales", async (req) => {
    const member = await staff(req, "catalog");
    const sale = z
      .object({
        sku: z.string().max(80),
        kind: z.enum(["discount", "flash"]),
        percent: z.number().int().min(1).max(90),
        start: z.string().datetime(),
        end: z.string().datetime().nullable(),
      })
      .parse(req.body);
    if (
      (sale.kind === "flash" && !sale.end) ||
      (sale.end &&
        (Date.parse(sale.end) <= Date.parse(sale.start) ||
          Date.parse(sale.end) <= Date.now()))
    )
      throw new ShopError(
        400,
        "Choose a future end time after the start. Flash sales need an end time.",
      );
    return transaction(async (db) => {
      if (
        !(
          await db.query("SELECT sku FROM variants WHERE sku=$1 FOR UPDATE", [
            sale.sku,
          ])
        ).rowCount
      )
        throw new ShopError(404, "Variant unavailable.");
      if (
        (
          await db.query(
            "SELECT id FROM sale_offers WHERE sku=$1 AND NOT cancelled AND tstzrange(starts_at,ends_at,'[)') && tstzrange($2,$3,'[)')",
            [sale.sku, sale.start, sale.end],
          )
        ).rowCount
      )
        throw new ShopError(
          409,
          "This variant already has an offer during that window.",
        );
      const offer = (
        await db.query(
          "INSERT INTO sale_offers(sku,kind,percent,starts_at,ends_at) VALUES($1,$2,$3,$4,$5) RETURNING *",
          [sale.sku, sale.kind, sale.percent, sale.start, sale.end],
        )
      ).rows[0];
      await db.query(
        "INSERT INTO staff_audit(actor,subject,action,current_value) VALUES($1,$2,'schedule sale',$3)",
        [member.login, sale.sku, offer],
      );
      return offer;
    });
  });
  app.post("/shop/staff/sales/cancel", async (req) => {
    const member = await staff(req, "catalog");
    const { id } = z.object({ id: z.string().uuid() }).parse(req.body);
    return transaction(async (db) => {
      const row = (
        await db.query(
          "UPDATE sale_offers SET cancelled=true WHERE id=$1 AND NOT cancelled AND (ends_at IS NULL OR ends_at>now()) RETURNING sku",
          [id],
        )
      ).rows[0];
      if (!row) throw new ShopError(409, "This sale is no longer open.");
      await db.query(
        "INSERT INTO staff_audit(actor,subject,action,current_value) VALUES($1,$2,'cancel sale',$3)",
        [member.login, row.sku, { id, cancelled: true }],
      );
      return { ok: true };
    });
  });
}
