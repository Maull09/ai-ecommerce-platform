import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
process.loadEnvFile(".env");
const base = process.env.WEB_ORIGIN || "http://127.0.0.1:3100";
const create = await fetch(base + "/shop/session", {
  method: "POST",
  headers: { Origin: base, "content-type": "application/json" },
  body: "{}",
});
assert.equal(create.status, 200);
const cookie = create.headers.getSetCookie()[0].split(";")[0];
const headers = {
  Origin: base,
  Cookie: cookie,
  "content-type": "application/json",
};
const report = {
  model: process.env.OLLAMA_MODEL,
  test: "Live catalog to in-chat purchase",
  turns: [],
};
async function api(path, data) {
  const result = await fetch(base + path, {
    headers,
    ...(data === undefined
      ? {}
      : { method: "POST", body: JSON.stringify(data) }),
  });
  if (!result.ok)
    throw new Error(
      path + " returned " + result.status + " " + (await result.text()),
    );
  return result.json();
}
async function turn(message) {
  const started = performance.now();
  const response = await fetch(base + "/assistant/turn", {
    method: "POST",
    headers,
    body: JSON.stringify({ message }),
    signal: AbortSignal.timeout(195000),
  });
  if (!response.ok) throw new Error("Chat returned " + response.status);
  let buffer = "",
    firstOutputMs = null,
    entry,
    usage,
    quote,
    tools = [];
  for await (const bytes of response.body.pipeThrough(
    new TextDecoderStream(),
  )) {
    buffer += bytes;
    let newline;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.error) throw new Error(event.error);
      if (event.tool || event.text)
        firstOutputMs ??= Math.round(performance.now() - started);
      if (event.tool) tools.push(event.tool);
      if (event.done) {
        entry = event.entry;
        usage = event.usage;
      }
      if (event.quote) quote = event.quote;
    }
  }
  const result = {
    message,
    firstOutputMs,
    elapsedMs: Math.round(performance.now() - started),
    tools,
    usage,
    reply: entry?.content,
  };
  report.turns.push(result);
  console.log(JSON.stringify(result));
  assert.ok(entry, "Chat turn did not finish");
  return { entry, quote };
}
try {
  const found = await turn(
    "Find a waterproof backpack under $100. Show the matching gear.",
  );
  assert.ok(
    found.entry.products?.some((p) => p.sku === "summit-navy"),
    "Expected the 20 L pack in search results",
  );
  await turn(
    "Add one of the blue 20 L Ridgeline Rolltops you just showed me to my bag.",
  );
  const bag = await api("/shop/cart");
  assert.equal(bag.items.length, 1);
  assert.equal(bag.items[0].sku, "summit-navy");
  assert.equal(bag.items[0].quantity, 1);
  await api("/shop/delivery", {
    email: "live-" + randomUUID() + "@example.test",
    address: "12 Test Trail",
    shipping: "standard",
  });
  const review = await turn(
    "I want to buy the pack in my bag. Get my checkout quote for review.",
  );
  assert.ok(review.quote, "Expected an actionable server quote in chat");
  assert.equal(review.quote.total, 9345);
  assert.match(review.entry.content, /total is \$93\.45/);
  assert.match(review.entry.content, /\$4\.45 demo tax/);
  const payment = await api("/shop/checkout", { quoteId: review.quote.id });
  await api("/sim/action", { access: payment.access, action: "approve" });
  const orders = await api("/shop/orders");
  assert.equal(orders[0].status, "paid");
  report.order = orders[0].id;
  report.passed = true;
} finally {
  await mkdir(".local", { recursive: true });
  await writeFile(".local/live-model.json", JSON.stringify(report, null, 2));
}
