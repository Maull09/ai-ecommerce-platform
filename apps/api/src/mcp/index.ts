import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { semanticSearch } from "../../../../packages/commerce/src/discovery.ts";
import { search } from "../../../../packages/commerce/src/catalog.ts";
import {
  cart,
  setItem,
  quote,
} from "../../../../packages/commerce/src/cart.ts";
import { orders } from "../../../../packages/commerce/src/orders.ts";
import { verify } from "../../../../packages/commerce/src/local.ts";
const content = (data: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
});
export function mountMcp(app: FastifyInstance) {
  app.post("/mcp", async (req, reply) => {
    const guest = verify(
      req.headers.authorization?.replace(/^Bearer /, ""),
      "commerce:mcp",
    );
    const mcp = new McpServer({ name: "fieldwork-commerce", version: "1.0.0" });
    mcp.registerTool(
      "search_products",
      {
        description:
          "Find in-stock gear by short keywords and an optional budget in US dollars.",
        inputSchema: {
          query: z
            .string()
            .max(160)
            .optional()
            .describe(
              "Product type, color or feature, for example waterproof backpack. Omit prices and conversational words.",
            ),
          semantic: z
            .boolean()
            .optional()
            .describe(
              "Use local embeddings to find gear by activities or intended use.",
            ),
          capacity: z
            .number()
            .positive()
            .max(10000)
            .optional()
            .describe("Exact volume in liters"),
          laptop: z
            .number()
            .positive()
            .max(30)
            .optional()
            .describe("Laptop size in inches"),
          waterproof: z.enum(["yes"]).optional(),
          sort: z.enum(["name", "price-asc", "price-desc"]).optional(),
          maxPriceUsd: z
            .number()
            .nonnegative()
            .max(100000)
            .optional()
            .describe("Maximum price in dollars. For under $100, pass 100."),
        },
      },
      async ({
        query,
        maxPriceUsd,
        capacity,
        laptop,
        waterproof,
        sort,
        semantic,
      }) =>
        content(
          await (semantic ? semanticSearch : search)({
            query,
            capacity,
            laptop,
            waterproof,
            sort,
            available: "yes",
            maxCents:
              maxPriceUsd === undefined
                ? undefined
                : Math.round(maxPriceUsd * 100),
          }),
        ),
    );
    mcp.registerTool(
      "get_cart",
      {
        description: "Read this shopper’s bag and version before updating it.",
        inputSchema: {},
      },
      async () => {
        const { items, version } = await cart(guest);
        return content({ items, version });
      },
    );
    mcp.registerTool(
      "set_cart_item",
      {
        description:
          "Set absolute quantity for one exact catalog SKU at the current bag version. Zero removes it.",
        inputSchema: {
          sku: z.string(),
          quantity: z.number().int().min(0).max(30),
          version: z.number().int().nonnegative(),
          requestId: z.string().uuid(),
        },
      },
      async (args) => content(await setItem(guest, args)),
    );
    mcp.registerTool(
      "quote_checkout",
      {
        description:
          "Return the current bag total for review. Customer enters address and confirms in the form.",
        inputSchema: {},
      },
      async () => content(await quote(guest)),
    );
    mcp.registerTool(
      "get_order_status",
      {
        description: "Read this shopper’s recent orders and shipment status.",
        inputSchema: {},
      },
      async () => content(await orders(guest)),
    );
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await mcp.connect(transport);
    reply.hijack();
    reply.raw.on("close", () => {
      void mcp.close();
    });
    await transport.handleRequest(req.raw, reply.raw, req.body);
  });
}
