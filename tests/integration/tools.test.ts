import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
process.loadEnvFile(".env");
const base = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const schema = "test_" + randomUUID().replaceAll("-", "");
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set("options", "-c search_path=" + schema);
process.env.DATABASE_URL = url.href;
const { mountMcp } = await import("../../apps/api/src/mcp/index.ts");
const { server } = await import("../../apps/api/src/http/server.ts");
const { token } = await import("../../packages/commerce/src/local.ts");
const { pool } = await import("../../packages/db/index.ts");
before(async () => {
  await base.query("CREATE SCHEMA " + schema);
  for (const file of (await readdir("packages/db/migrations")).sort())
    await pool.query(await readFile("packages/db/migrations/" + file, "utf8"));
  await pool.query(await readFile("packages/db/seed.sql", "utf8"));
});
after(async () => {
  await pool.end();
  await base.query("DROP SCHEMA " + schema + " CASCADE");
  await base.end();
});
test("real MCP client sees scoped shopping tools and can search seeded products", async () => {
  const app = server();
  mountMcp(app);
  const address = await app.listen({ host: "127.0.0.1", port: 0 });
  const client = new Client({ name: "test-shopper", version: "1" });
  try {
    const denied = await fetch(address + "/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(denied.status, 401);
    const auth = token(randomUUID(), "commerce:mcp", 60000);
    await client.connect(
      new StreamableHTTPClientTransport(new URL(address + "/mcp"), {
        requestInit: { headers: { Authorization: "Bearer " + auth } },
      }),
    );
    const { tools } = await client.listTools();
    assert.equal(tools.length, 5);
    const result = await client.callTool({
      name: "search_products",
      arguments: { query: "waterproof backpack", maxPriceUsd: 100 },
    });
    assert.ok(!result.isError);
    assert.match((result.content as { text: string }[])[0].text, /summit-navy/);
    const sale = await client.callTool({
      name: "search_products",
      arguments: { query: "Rill Folding Bowl", maxPriceUsd: 16 },
    });
    const payload = JSON.parse((sale.content as { text: string }[])[0].text);
    assert.equal(payload[0].sku, "rill-500");
    assert.equal(payload[0].cents, 1530);
  } finally {
    await client.close();
    await app.close();
  }
});
