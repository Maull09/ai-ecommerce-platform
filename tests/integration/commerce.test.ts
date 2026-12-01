import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
process.loadEnvFile(".env");
const base = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const schema = "test_" + randomUUID().replaceAll("-", "");
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set("options", "-c search_path=" + schema);
process.env.DATABASE_URL = url.href;
const { pool } = await import("../../packages/db/index.ts");
const { cart, setItem, saveDelivery, quote } =
  await import("../../packages/commerce/src/cart.ts");
const { checkout, settle, orders, ship } =
  await import("../../packages/commerce/src/orders.ts");
const { search } = await import("../../packages/commerce/src/catalog.ts");
const { token, verify } = await import("../../packages/commerce/src/local.ts");
before(async () => {
  await base.query("CREATE SCHEMA " + schema);
  for (const file of (await readdir("packages/db/migrations")).sort()) {
    await pool.query(await readFile("packages/db/migrations/" + file, "utf8"));
  }
  await pool.query(await readFile("packages/db/seed.sql", "utf8"));
});
after(async () => {
  await pool.end();
  if (/^test_[0-9a-f]{32}$/.test(schema))
    await base.query("DROP SCHEMA " + schema + " CASCADE");
  await base.end();
});
test("capacity, waterproof and laptop filters combine with stable price cursors", async () => {
  const filtered = await search({
    capacity: 20,
    waterproof: "yes",
    laptop: 15,
    available: "yes",
  });
  assert.deepEqual(
    filtered.map((v) => v.sku),
    ["summit-navy"],
  );
  assert.equal(
    (await search({ capacity: 0.5, category: "Hydration" }))[0].sku,
    "mesa-rust-500",
  );
  for (const sort of ["price-asc", "price-desc"] as const) {
    const rows = await search({ sort });
    assert.deepEqual(
      rows.map((v) => v.cents),
      rows
        .map((v) => v.cents)
        .sort((a, b) => (sort === "price-asc" ? a - b : b - a)),
    );
    assert.deepEqual(
      (await search({ sort }, rows[4].sku)).map((v) => v.sku),
      rows.slice(5).map((v) => v.sku),
    );
  }
});
test("account sessions share addresses and purchases, restrict reviews, and repeat at current prices", async () => {
  const { authenticate, account, signOut, shopper } =
    await import("../../packages/commerce/src/customers.ts");
  const { addresses, saveAddress, rateProduct, reviews, buyAgain } =
    await import("../../packages/commerce/src/shopping.ts");
  const first = await guest(),
    other = await guest();
  const credentials = {
    email: "Hiker@example.test",
    password: "example-hiker-pass",
  };
  const firstCookie =
    "fw_account=" + (await authenticate("register", credentials, first));
  const id = (await account(firstCookie))!.shopper;
  await assert.rejects(
    authenticate(
      "login",
      { ...credentials, password: "incorrect password" },
      other,
    ),
    /Check your email/,
  );
  const otherCookie =
    "fw_account=" + (await authenticate("login", credentials, other));
  assert.equal(await shopper(otherCookie), id);
  await saveAddress(id, { address: "16 Trail Road" });
  assert.equal(
    (await addresses(await shopper(otherCookie)))[0].address,
    "16 Trail Road",
  );
  await assert.rejects(
    rateProduct(id, "ember", { rating: 4, body: "Nice mug" }),
    /purchase/,
  );
  const q = await prepared(id, "ember-cream-350");
  await checkout(id, q.id);
  await settle({
    id: randomUUID(),
    orderId: q.id,
    status: "paid",
    currency: "USD",
    cents: q.total,
  });
  await rateProduct(id, "ember", { rating: 4, body: "Easy to pack." });
  await rateProduct(id, "ember", { rating: 5, body: "Fits perfectly." });
  const ratings = await reviews("ember", id);
  assert.equal(ratings.count, 1);
  assert.equal(ratings.average, 5);
  await assert.rejects(buyAgain(other, q.id, 0), /unavailable/);
  await pool.query(
    "UPDATE variants SET cents=1750 WHERE sku='ember-cream-350'",
  );
  const before = (await cart(id)).version;
  const result = await buyAgain(id, q.id, before);
  assert.equal(result.added[0].cents, 1750);
  await assert.rejects(buyAgain(id, q.id, before), /changed/);
  await pool.query(
    "UPDATE variants SET published=false WHERE sku='ember-cream-350'",
  );
  assert.equal(
    (await buyAgain(id, q.id, (await cart(id)).version)).unavailable.length,
    1,
  );
  await signOut(firstCookie);
  assert.ok(!(await account(firstCookie)));
  assert.equal(await shopper(otherCookie), id);
});
async function guest() {
  const id = randomUUID();
  await pool.query("INSERT INTO guests(id) VALUES($1)", [id]);
  return id;
}
async function prepared(id: string, sku: string) {
  await setItem(id, { sku, quantity: 1, version: 0, requestId: randomUUID() });
  await saveDelivery(id, {
    address: "14 Trail Road",
    email: "test@example.test",
    shipping: "standard",
  });
  return quote(id);
}
test("an expired quote needs a fresh review before any stock is reserved", async () => {
  const shopper = await guest();
  const review = await prepared(shopper, "summit-navy");
  await pool.query(
    "UPDATE quotes SET expires=now()-interval '1 second' WHERE id=$1",
    [review.id],
  );
  await assert.rejects(checkout(shopper, review.id), /fresh quote/);
  assert.equal((await orders(shopper)).length, 0);
  assert.equal((await cart(shopper)).items[0].quantity, 1);
});
test("catalog filters include the waterproof 20 L variant under $100", async () => {
  const result = await search({ query: "waterproof", maxCents: 10000 });
  assert.deepEqual(
    result.map((v) => v.sku),
    ["summit-navy"],
  );
});
test("retries, stale cart versions, and shopper ownership", async () => {
  const a = await guest(),
    b = await guest();
  const change = {
    sku: "sling-moss",
    version: 0,
    quantity: 1,
    requestId: randomUUID(),
  };
  assert.deepEqual(await setItem(a, change), await setItem(a, change));
  await assert.rejects(
    setItem(a, { ...change, requestId: randomUUID() }),
    /bag changed/,
  );
  assert.equal((await cart(b)).items.length, 0);
  assert.throws(() => verify(token(a, "guest", 60000), "commerce:mcp"));
});
test("100 shoppers competing for one unit yield one order and one receipt", async () => {
  await pool.query("UPDATE variants SET available=1 WHERE sku='canteen-rust'");
  const shoppers = await Promise.all(
    Array.from({ length: 100 }, () => guest()),
  );
  const quotes = await Promise.all(
    shoppers.map((s) => prepared(s, "canteen-rust")),
  );
  const results = await Promise.allSettled(
    quotes.map((q, i) => checkout(shoppers[i], q.id)),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const i = results.findIndex((r) => r.status === "fulfilled");
  const q = quotes[i];
  assert.equal((await checkout(shoppers[i], q.id)).id, q.id);
  await assert.rejects(checkout(shoppers[(i + 1) % 100], q.id));
  const payment = {
    id: randomUUID(),
    orderId: q.id,
    status: "paid" as const,
    cents: q.total,
    currency: "USD",
  };
  await assert.rejects(settle({ ...payment, cents: q.total - 1 }), /mismatch/);
  await Promise.all([settle(payment), settle(payment)]);
  assert.equal((await orders(shoppers[i]))[0].status, "paid");
  assert.equal(
    (await pool.query("SELECT * FROM outbox WHERE order_id=$1", [q.id]))
      .rowCount,
    1,
  );
  await ship(q.id, "Trail Post", "TEST-123");
  assert.equal((await orders(shoppers[i]))[0].tracking, "TEST-123");
});
test("quote rejects repricing and a declined payment releases inventory once", async () => {
  const id = await guest(),
    q = await prepared(id, "summit-large");
  await pool.query(
    "UPDATE variants SET cents=cents+25 WHERE sku='summit-large'",
  );
  await assert.rejects(checkout(id, q.id), /Price or stock/);
  const next = await quote(id);
  await checkout(id, next.id);
  const event = {
    id: randomUUID(),
    orderId: next.id,
    cents: next.total,
    currency: "USD",
    status: "declined" as const,
  };
  await settle(event);
  await settle(event);
  assert.equal(
    (
      await pool.query(
        "SELECT available FROM variants WHERE sku='summit-large'",
      )
    ).rows[0].available,
    12,
  );
  await settle({ ...event, id: randomUUID(), status: "paid" });
  assert.equal((await orders(id))[0].status, "exception");
});
