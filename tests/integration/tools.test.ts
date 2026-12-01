import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { mountMcp } from "../../apps/api/src/mcp/index.ts";
import { server } from "../../apps/api/src/http/server.ts";
import { token } from "../../packages/commerce/src/local.ts";
import { pool } from "../../packages/db/index.ts";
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
  } finally {
    await client.close();
    await app.close();
    await pool.end();
  }
});
