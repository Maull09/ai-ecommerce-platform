import { pool } from "../../db/index.ts";
import { z } from "zod";
export class ShopError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
export const filters = z.object({
  query: z.string().trim().max(160).default(""),
  category: z.string().max(50).default(""),
  maxCents: z.coerce.number().int().nonnegative().optional(),
  capacity: z.coerce.number().positive().max(10000).optional(),
  laptop: z.coerce.number().positive().max(30).optional(),
  waterproof: z.enum(["yes"]).optional(),
  offer: z.enum(["all", "sale", "flash"]).default("all"),
  sort: z.enum(["name", "price-asc", "price-desc"]).default("name"),
  available: z.enum(["yes", "all"]).default("all"),
});
export async function search(input: z.input<typeof filters>, after?: string) {
  const f = filters.parse(input);
  const keywords = f.query
    .toLowerCase()
    .replace(/\b(?:backpacks?|pack)\b/g, "packs")
    .replace(/\b(?:water\s+)?bottles?\b/g, "canteen")
    .replace(/\b(\d+)l\b/g, "$1 l")
    .replace(/\b(\d+)\s+inch\b/g, "$1-inch");
  const sortKey = {
    name: "name,cents,sku",
    "price-asc": "cents,name,sku",
    "price-desc": "(-cents),name,sku",
  }[f.sort];
  const result = await pool.query(
    `SELECT *,release_date::text AS release_date FROM catalog_variants WHERE published
    AND ($1='' OR to_tsvector('simple',name || ' ' || category || ' ' || color || ' ' || specs) @@ plainto_tsquery('simple',$1))
    AND ($2='' OR category=$2) AND ($3::int IS NULL OR cents<=$3)
    AND ($9='all' OR ($9='sale' AND sale_kind IS NOT NULL) OR sale_kind=$9)
    AND ($4='all' OR available>0)
    AND ($5::text IS NULL OR (${sortKey}) > (SELECT ${sortKey} FROM shop_variants WHERE sku=$5))
    AND ($6::numeric IS NULL OR capacity_l=$6) AND ($7::numeric IS NULL OR laptop_inches >= $7)
    AND ($8::boolean IS NULL OR waterproof=$8)
    ORDER BY ${sortKey} LIMIT 60`,
    [
      keywords,
      f.category,
      f.maxCents ?? null,
      f.available,
      after ?? null,
      f.capacity ?? null,
      f.laptop ?? null,
      f.waterproof ? true : null,
      f.offer,
    ],
  );
  if (!result.rowCount && !after) await metric("empty_search");
  return result.rows;
}
export async function metric(event: string) {
  await pool.query(
    "INSERT INTO metrics(event) VALUES($1) ON CONFLICT(day,event) DO UPDATE SET count=metrics.count+1",
    [event],
  );
}

export async function featuredGear() {
  const [deals, popular] = await Promise.all([
    pool.query(`SELECT * FROM (
      SELECT DISTINCT ON (product_code) * FROM catalog_variants
      WHERE published AND available>0 AND sale_kind IS NOT NULL
      ORDER BY product_code,(sale_kind='flash') DESC,sale_percent DESC,cents,sku
    ) picks ORDER BY (sale_kind='flash') DESC,sale_percent DESC,name,sku LIMIT 4`),
    pool.query(`SELECT * FROM (
      SELECT DISTINCT ON (product_code) * FROM catalog_variants
      WHERE published AND sold_count>0
      ORDER BY product_code,(available>0) DESC,cents,sku
    ) picks ORDER BY sold_count DESC,name,sku LIMIT 4`),
  ]);
  return { deals: deals.rows, popular: popular.rows };
}
