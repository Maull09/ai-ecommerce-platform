// Start only for repeatable chat benchmarks. Configure OLLAMA_URL for the chat process explicitly.
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
const port = Number(process.env.FIXTURE_PORT || 11436);
createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/api/chat") {
    res.writeHead(404).end();
    return;
  }
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1000000) {
      res.writeHead(413).end();
      return;
    }
  }
  const { messages } = JSON.parse(body);
  const turn = messages.slice(messages.findLastIndex((m) => m.role === "user"));
  const action = turn[0].content.toLowerCase();
  const output = (name, args) => ({
    role: "assistant",
    content: "",
    tool_calls: [{ function: { name, arguments: args } }],
  });
  let message;
  if (turn.length === 1 && action.includes("quote"))
    message = output("quote_checkout", {});
  else if (turn.length === 1)
    message = output("search_products", {
      query: "waterproof",
      maxPriceUsd: 100,
    });
  else if (action.includes("add") && turn.length === 3)
    message = output("get_cart", {});
  else if (action.includes("add") && turn.length === 5) {
    const items = JSON.parse(turn[2].content),
      cart = JSON.parse(turn[4].content);
    message = output("set_cart_item", {
      sku: items[0].sku,
      quantity: 1,
      version: cart.version,
    });
  } else
    message = {
      role: "assistant",
      content: action.includes("add")
        ? "Check your bag for the selected pack."
        : "**Waterproof picks**\n\n- Check the specifications below.",
    };
  await delay(Number(process.env.FIXTURE_DELAY_MS || 100));
  res
    .writeHead(200, { "content-type": "application/x-ndjson" })
    .end(JSON.stringify({ message, done: true }) + "\n");
}).listen(port, "127.0.0.1", () =>
  console.log("Deterministic model fixture on", port),
);
