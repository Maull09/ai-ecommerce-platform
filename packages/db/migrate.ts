import { readFile, readdir } from "node:fs/promises";
import { pool, transaction } from "./index.ts";
try {
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(420003)");
    await db.query(
      "CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY)",
    );
    const folder = new URL("./migrations/", import.meta.url);
    for (const name of (await readdir(folder)).sort()) {
      if (
        (await db.query("SELECT 1 FROM migrations WHERE name=$1", [name]))
          .rowCount
      )
        continue;
      await db.query(await readFile(new URL(name, folder), "utf8"));
      await db.query("INSERT INTO migrations VALUES($1)", [name]);
    }
    await db.query(
      await readFile(new URL("./seed.sql", import.meta.url), "utf8"),
    );
    if (process.argv.includes("--demo")) {
      const { seedDemo } = await import("../../scripts/demo/seed.ts");
      console.log(await seedDemo(db));
    }
  });
  console.log("Schema and seed catalog ready.");
} finally {
  await pool.end();
}
