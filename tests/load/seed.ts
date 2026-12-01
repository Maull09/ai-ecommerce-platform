import { pool } from "../../packages/db/index.ts";
const size = Number(process.argv[2] ?? 1000);
if (!Number.isInteger(size) || size < 1 || size > 100000)
  throw new Error("Choose 1 to 100000 synthetic variants.");
try {
  const result = await pool.query(
    `INSERT INTO variants(product_code,sku,name,category,color,specs,image,cents,available,published)
    SELECT 'training-'||n,'load-'||n,'Training pack '||lpad(n::text,6,'0'),'Load fixtures','Navy','20 L · Training catalog','/gear/summit.jpg',2000+n%8000,10,true
    FROM generate_series(1,$1::int) n ON CONFLICT DO NOTHING`,
    [size],
  );
  console.log(
    result.rowCount,
    "synthetic catalog rows added. Use a dedicated local database for benchmarks.",
  );
} finally {
  await pool.end();
}
