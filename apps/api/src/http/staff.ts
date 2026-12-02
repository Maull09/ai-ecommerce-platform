import type { FastifyInstance, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { z } from "zod";
import {
  cookie,
  key,
  same,
  token,
  verify,
  browserOrigin,
} from "../../../../packages/commerce/src/local.ts";
import { pool, transaction } from "../../../../packages/db/index.ts";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
import {
  ship,
  progressOrder,
} from "../../../../packages/commerce/src/orders.ts";
const image = z
  .string()
  .regex(/^\/(gear\/[a-z0-9-]+\.jpg|shop\/images\/[a-f0-9-]{36}\.jpg)$/);
const variant = z.object({
  product_code: z.string().regex(/^[a-z0-9-]{1,80}$/),
  sku: z.string().regex(/^[a-z0-9-]{1,80}$/),
  name: z.string().trim().min(1).max(100),
  category: z.string().min(1).max(50),
  color: z.string().max(60),
  specs: z.string().max(300),
  image,
  cents: z.number().int().positive().max(10000000),
  available: z.number().int().min(0).max(1000000),
  published: z.boolean(),
  releaseDate: z.string().date().nullable().optional(),
  gallery: z
    .array(z.object({ image, label: z.string().trim().min(1).max(100) }))
    .max(12)
    .optional(),
  expectedAvailable: z.number().int().optional(),
});
function staff(req: FastifyRequest) {
  verify(cookie(req.headers.cookie, "fw_staff"), "staff");
}
export function staffRoutes(app: FastifyInstance) {
  app.post("/shop/staff/login", async (req, reply) => {
    browserOrigin(req.headers.origin);
    const { password } = z
      .object({ password: z.string().max(256) })
      .parse(req.body);
    if (!same(password, key("STAFF_KEY")))
      throw new ShopError(403, "Invalid staff key.");
    reply.header(
      "Set-Cookie",
      "fw_staff=" +
        token("local-staff", "staff", 3600000) +
        "; HttpOnly; SameSite=Strict; Path=/shop/staff; Max-Age=3600",
    );
    return { ok: true };
  });
  app.get("/shop/staff/state", async (req) => {
    staff(req);
    return {
      promotions: (await pool.query("SELECT * FROM promotions ORDER BY code"))
        .rows,
      questions: (
        await pool.query(
          "SELECT id,sku,question FROM product_questions WHERE answer IS NULL ORDER BY created LIMIT 100",
        )
      ).rows,
      handoffs: (
        await pool.query(
          "SELECT id,excerpt FROM handoffs WHERE reply IS NULL ORDER BY created LIMIT 100",
        )
      ).rows,
      variants: (
        await pool.query(
          "SELECT *,release_date::text AS release_date FROM variants ORDER BY name,sku LIMIT 250",
        )
      ).rows,
      orders: (
        await pool.query(
          "SELECT id,summary,status,carrier,tracking,delivery FROM orders ORDER BY created DESC LIMIT 100",
        )
      ).rows,
      delayedMail: (
        await pool.query(
          "SELECT order_id,kind,attempts,retry_at FROM outbox WHERE attempts>0 AND sent IS NULL ORDER BY retry_at LIMIT 100",
        )
      ).rows,
      metrics: (
        await pool.query(
          "SELECT event,sum(count)::int AS count FROM metrics GROUP BY event",
        )
      ).rows,
    };
  });
  app.post("/shop/staff/variant", async (req) => {
    staff(req);
    browserOrigin(req.headers.origin);
    const v = variant.parse(req.body);
    await transaction(async (db) => {
      const changed = await db.query(
        `INSERT INTO variants(sku,name,category,color,specs,image,cents,available,published,product_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$11)
        ON CONFLICT(sku) DO UPDATE SET name=$2,category=$3,color=$4,specs=$5,image=$6,cents=$7,available=$8,published=$9 WHERE variants.available=$10`,
        [
          v.sku,
          v.name,
          v.category,
          v.color,
          v.specs,
          v.image,
          v.cents,
          v.available,
          v.published,
          v.expectedAvailable ?? null,
          v.product_code,
        ],
      );
      if (!changed.rowCount)
        throw new ShopError(409, "Inventory changed. Reload before saving.");
      if (v.releaseDate !== undefined)
        await db.query("UPDATE variants SET release_date=$2 WHERE sku=$1", [
          v.sku,
          v.releaseDate,
        ]);
      if (v.gallery)
        await db.query("UPDATE variants SET gallery=$2 WHERE sku=$1", [
          v.sku,
          JSON.stringify(v.gallery),
        ]);
      await db.query(
        "INSERT INTO staff_log(actor,sku,change) VALUES('local-staff',$1,$2)",
        [v.sku, v],
      );
    });
    return { ok: true };
  });
  app.post("/shop/staff/image", async (req) => {
    staff(req);
    browserOrigin(req.headers.origin);
    const bytes = Buffer.from(
      z.object({ jpeg: z.string().max(3200000) }).parse(req.body).jpeg,
      "base64",
    );
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
      throw new ShopError(400, "Choose a JPEG image.");
    const filename = randomUUID() + ".jpg";
    await mkdir(".local/uploads", { recursive: true });
    await writeFile(".local/uploads/" + filename, bytes);
    return { image: "/shop/images/" + filename };
  });
  app.get("/shop/images/:file", async (req, reply) => {
    const { file } = z
      .object({ file: z.string().regex(/^[a-f0-9-]{36}\.jpg$/) })
      .parse(req.params);
    try {
      return reply
        .header("Cache-Control", "public, max-age=86400")
        .type("image/jpeg")
        .send(await readFile(".local/uploads/" + file));
    } catch {
      throw new ShopError(404, "Image not found.");
    }
  });
  app.post("/shop/staff/promotion", async (req) => {
    staff(req);
    const { code, percent, active } = z
      .object({
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9-]{2,40}$/),
        percent: z.number().int().min(1).max(100),
        active: z.boolean(),
      })
      .parse(req.body);
    await pool.query(
      "INSERT INTO promotions VALUES($1,$2,$3) ON CONFLICT(code) DO UPDATE SET percent=excluded.percent,active=excluded.active",
      [code, percent, active],
    );
    return { ok: true };
  });
  app.post("/shop/staff/progress", async (req) => {
    staff(req);
    const { id, status } = z
      .object({
        id: z.string().uuid(),
        status: z.enum(["ready", "collected", "delivered", "refunded"]),
      })
      .parse(req.body);
    await progressOrder(id, status);
    return { ok: true };
  });
  app.post("/shop/staff/respond", async (req) => {
    staff(req);
    const { kind, id, reply } = z
      .object({
        kind: z.enum(["question", "handoff"]),
        id: z.string().uuid(),
        reply: z.string().trim().min(1).max(1500),
      })
      .parse(req.body);
    const updated = await pool.query(
      kind === "question"
        ? "UPDATE product_questions SET answer=$2 WHERE id=$1 AND answer IS NULL"
        : "UPDATE handoffs SET reply=$2 WHERE id=$1 AND reply IS NULL",
      [id, reply],
    );
    if (!updated.rowCount)
      throw new ShopError(409, "This request has already been handled.");
    return { ok: true };
  });
  app.post("/shop/staff/ship", async (req) => {
    staff(req);
    browserOrigin(req.headers.origin);
    const { id, carrier, tracking } = z
      .object({
        id: z.string().uuid(),
        carrier: z.string().trim().min(1).max(80),
        tracking: z.string().trim().min(1).max(120),
      })
      .parse(req.body);
    await ship(id, carrier, tracking);
    return { ok: true };
  });
}
