import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
process.loadEnvFile(".env");
const base = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const schema = "test_" + randomUUID().replaceAll("-", "");
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set("options", "-c search_path=" + schema);
process.env.DATABASE_URL = url.href;
const { pool } = await import("../../packages/db/index.ts");
const { server } = await import("../../apps/api/src/http/server.ts");
const { staffRoutes } = await import("../../apps/api/src/http/staff.ts");
const { shoppingExtras } = await import(
  "../../apps/api/src/http/shopping-extras.ts"
);
const { authenticate } = await import(
  "../../packages/commerce/src/customers.ts"
);
const { token, origin } = await import("../../packages/commerce/src/local.ts");
const { setItem, saveDelivery, quote } = await import(
  "../../packages/commerce/src/cart.ts"
);
const { checkout, settle } = await import(
  "../../packages/commerce/src/orders.ts"
);
const app = server();
staffRoutes(app);
shoppingExtras(app);
async function request(
  path: string,
  cookie = "",
  body?: Record<string, unknown>,
  status = 200,
) {
  const res = await app.inject({
    method: body ? "POST" : "GET",
    url: "/shop/" + path,
    headers: { cookie, origin: origin() },
    payload: body,
  });
  assert.equal(
    res.statusCode,
    status,
    path + " " + (res.statusCode === status ? "" : res.body),
  );
  return res;
}
async function login(login?: string) {
  const response = await request(
    "staff/login",
    "",
    login
      ? { login, password: "local-operations-test" }
      : { password: process.env.STAFF_KEY },
  );
  return "fw_staff=" + response.cookies[0].value;
}
async function guest() {
  const id = randomUUID();
  await pool.query("INSERT INTO guests(id) VALUES($1)", [id]);
  return { id, cookie: "fw_guest=" + token(id, "guest", 60000) };
}
before(async () => {
  await base.query("CREATE SCHEMA " + schema);
  for (const name of (await readdir("packages/db/migrations")).sort())
    await pool.query(await readFile("packages/db/migrations/" + name, "utf8"));
  await pool.query(await readFile("packages/db/seed.sql", "utf8"));
});
after(async () => {
  await app.close();
  await pool.end();
  await base.query("DROP SCHEMA " + schema + " CASCADE");
  await base.end();
});
test("wishlist sharing is revocable and restock subscriptions follow one SKU", async () => {
  const g = await guest();
  const cookie =
    "fw_account=" +
    (await authenticate(
      "register",
      { email: "test@fieldwork.example.test", password: "wishlist-test-only" },
      g.id,
    ));
  const sku = "delta-hand";
  await pool.query("UPDATE variants SET available=0 WHERE sku=$1", [sku]);
  await request("wishlist", cookie, { sku, action: "subscribe" });
  const { key } = (
    await request("wishlist/sharing", cookie, { enabled: true })
  ).json();
  const items = (await request("shared-list/" + key)).json();
  assert.deepEqual(
    items.map((r: { sku: string }) => r.sku),
    [sku],
  );
  assert.ok(!("shopper" in items[0]) && !("alert" in items[0]));
  await pool.query("UPDATE variants SET available=available+1 WHERE sku=$1", [
    sku,
  ]);
  await pool.query("UPDATE variants SET available=available+1 WHERE sku=$1", [
    sku,
  ]);
  assert.equal(
    (await pool.query("SELECT * FROM restock_mail WHERE sku=$1", [sku]))
      .rowCount,
    1,
  );
  await request("wishlist", cookie, { sku, action: "unsubscribe" });
  assert.equal((await pool.query("SELECT * FROM restock_mail")).rowCount, 0);
  await pool.query("UPDATE variants SET available=0 WHERE sku=$1", [sku]);
  await request("wishlist", cookie, { sku, action: "subscribe" });
  await pool.query("UPDATE variants SET available=1 WHERE sku=$1", [sku]);
  const mail = (await import("nodemailer")).default.createTransport({
    jsonTransport: true,
  });
  const { sendRestock } = await import("../../apps/worker/src/restock.ts");
  let sent = 0;
  mail.use("compile", (job, done) => {
    assert.equal(job.data.to, "test@fieldwork.example.test");
    assert.match(String(job.data.text), /variant=delta-hand/);
    sent++;
    done();
  });
  assert.equal(await sendRestock(mail), true);
  assert.equal(await sendRestock(mail), false);
  assert.equal(sent, 1);
  await request("wishlist/sharing", cookie, { enabled: false });
  await request("shared-list/" + key, "", undefined, 404);
  assert.equal((await request("wishlist", cookie)).json().items.length, 1);
});
test("bundles add all lines once for a bag version and leave the bag intact on shortage", async () => {
  const g = await guest();
  await request("bundles/cookset/add", g.cookie, { version: 0 });
  const cart = async () =>
    (await pool.query("SELECT cart,version FROM guests WHERE id=$1", [g.id]))
      .rows[0];
  const before = await cart();
  assert.deepEqual(before.cart, {
    "alder-1l": 1,
    "ember-cream-350": 2,
    "larch-19": 2,
  });
  await request("bundles/cookset/add", g.cookie, { version: 0 }, 409);
  await pool.query("UPDATE variants SET available=2 WHERE sku='larch-19'");
  await request("bundles/cookset/add", g.cookie, { version: 1 }, 409);
  assert.deepEqual(await cart(), before);
  await pool.query(
    "UPDATE variants SET available=10,trailhead=CASE WHEN sku='larch-19' THEN 10 ELSE 0 END WHERE sku IN ('larch-19','alder-1l')",
  );
  const kits = (await request("bundles")).json();
  assert.equal(
    kits.find((k: { code: string }) => k.code === "cookset").available,
    false,
  );
  await request("bundles/cookset/add", g.cookie, { version: 1 }, 409);
  assert.deepEqual(await cart(), before);
});
test("gifts, location reservations, staff roles, order search, tickets and audit use the same order", async () => {
  const mgr = await login();
  for (const role of ["catalog", "fulfillment"])
    await request("staff/accounts", mgr, {
      login: role,
      role,
      password: "local-operations-test",
    });
  const catalog = await login("catalog"),
    staff = await login("fulfillment");
  const sku = "flint-250";
  const variant = (
    await pool.query("SELECT * FROM variants WHERE sku=$1", [sku])
  ).rows[0];
  const edit = {
    ...variant,
    cents: 3000,
    available: 8,
    trailhead: 2,
    expectedAvailable: variant.available,
    expectedTrailhead: variant.trailhead,
  };
  await request("staff/variant", staff, edit, 403);
  await request("staff/variant", catalog, edit);
  const g = await guest(),
    other = await guest();
  await setItem(g.id, {
    sku,
    quantity: 2,
    requestId: randomUUID(),
    version: 0,
  });
  await saveDelivery(g.id, {
    shipping: "pickup",
    pickup: "Fieldwork Trailhead",
    email: "gift@example.test",
    gift: true,
    giftMessage: "Enjoy the trail!",
  });
  const q = await quote(g.id);
  assert.equal(q.giftFee, 400);
  assert.equal(q.total, 6700);
  await checkout(g.id, q.id);
  await checkout(g.id, q.id);
  const stock = async () =>
    (
      await pool.query(
        "SELECT available,trailhead FROM variants WHERE sku=$1",
        [sku],
      )
    ).rows[0];
  assert.deepEqual(await stock(), { available: 6, trailhead: 0 });
  await setItem(other.id, {
    sku,
    quantity: 1,
    requestId: randomUUID(),
    version: 0,
  });
  await saveDelivery(other.id, {
    shipping: "pickup",
    pickup: "Fieldwork Trailhead",
    email: "other@example.test",
  });
  await assert.rejects(quote(other.id), /fulfillment location/);
  await settle({
    id: randomUUID(),
    orderId: q.id,
    cents: q.total,
    currency: "USD",
    status: "paid",
  });
  const slip = (await request("staff/gift-slip/" + q.id, staff)).json();
  assert.deepEqual(slip, {
    id: q.id,
    message: "Enjoy the trail!",
    items: [{ name: variant.name, sku, quantity: 2 }],
  });
  assert.equal(
    (
      await request(
        "staff/state?reference=" + q.id.slice(0, 8) + "&status=paid",
        staff,
      )
    ).json().orders[0].id,
    q.id,
  );
  assert.deepEqual((await request("staff/state", catalog)).json().orders, []);
  const ticketPath = "orders/" + q.id + "/ticket";
  await request(ticketPath, other.cookie, { body: "Question" }, 404);
  await request(ticketPath, g.cookie, { body: "When can I collect my gift?" });
  const ticket = (await request("staff/work", staff))
    .json()
    .work.find((w: { kind: string }) => w.kind === "ticket");
  await request("staff/assign", staff, {
    kind: "ticket",
    id: ticket.id,
    owner: "fulfillment",
  });
  assert.equal(
    (await request("staff/work?owner=fulfillment", staff)).json().work[0].id,
    ticket.id,
  );
  await request("staff/ticket/" + ticket.id, staff, {
    body: "We will email you when it is ready.",
    close: true,
  });
  const thread = (await request(ticketPath, g.cookie)).json();
  assert.equal(thread.closed, true);
  assert.equal(thread.messages[1].staff, "fulfillment");
  await request("staff/progress", staff, { id: q.id, status: "refunded" });
  assert.deepEqual(await stock(), { available: 8, trailhead: 2 });
  await request("staff/audit", catalog, undefined, 403);
  const audit = (await request("staff/audit?subject=" + sku, mgr)).json();
  assert.ok(
    audit.some(
      (entry: {
        actor: string;
        previous: { cents: number };
        current_value: { cents: number };
      }) =>
        entry.actor === "catalog" &&
        entry.previous.cents === variant.cents &&
        entry.current_value.cents === 3000,
    ),
  );
  assert.equal(
    (await request("staff/audit?subject=" + q.id, mgr)).json()[0].current_value
      .status,
    "refunded",
  );
  await request("staff/accounts/role", mgr, {
    login: "catalog",
    role: "fulfillment",
  });
  await request("staff/state", catalog, undefined, 401);
  await request("staff/logout", staff, {});
  await request("staff/work", staff, undefined, 401);
});

test("scheduled pricing applies across catalog, kit, quote and order and expires without a worker", async () => {
  const manager = await login(),
    g = await guest(),
    sku = "alder-1l";
  const { search } = await import("../../packages/commerce/src/catalog.ts");
  const price = async () =>
    (await search({ query: "Alder Cook Pot", sort: "price-asc" })).find(
      (p) => p.sku === sku,
    );
  const base = (await price()).cents;
  const schedule = {
    sku,
    kind: "flash",
    percent: 25,
    start: new Date(Date.now() + 3600000).toISOString(),
    end: new Date(Date.now() + 7200000).toISOString(),
  };
  const future = (await request("staff/sales", manager, schedule)).json();
  assert.equal((await price()).cents, base);
  await request("staff/sales", manager, schedule, 409);
  await request("staff/sales/cancel", manager, { id: future.id });
  const kitPrice = async () =>
    (await request("bundles"))
      .json()
      .find((k: { code: string }) => k.code === "cookset").cents;
  const before = await kitPrice();
  const offer = (
    await request("staff/sales", manager, {
      ...schedule,
      start: new Date(Date.now() - 60000).toISOString(),
    })
  ).json();
  const discounted = Math.round(base * 0.75);
  assert.ok(
    (await search({ offer: "flash", maxCents: discounted })).some(
      (p) => p.sku === sku,
    ),
  );
  assert.ok(
    !(await search({ offer: "flash", maxCents: discounted - 1 })).some(
      (p) => p.sku === sku,
    ),
  );
  assert.equal((await price()).cents, discounted);
  assert.equal(await kitPrice(), before - base + discounted);
  await setItem(g.id, {
    sku,
    quantity: 1,
    version: 0,
    requestId: randomUUID(),
  });
  await saveDelivery(g.id, {
    email: "sale@example.test",
    address: "12 Sample Road",
    shipping: "standard",
  });
  const stale = await quote(g.id);
  assert.equal(stale.subtotal, discounted);
  assert.equal(stale.saleSavings, base - discounted);
  await pool.query(
    "UPDATE sale_offers SET ends_at=now()-interval '1 second' WHERE id=$1",
    [offer.id],
  );
  assert.equal((await price()).cents, base);
  await assert.rejects(checkout(g.id, stale.id), /changed/i);
  const fresh = await quote(g.id);
  await checkout(g.id, fresh.id);
  assert.equal(
    (await pool.query("SELECT summary FROM orders WHERE id=$1", [fresh.id]))
      .rows[0].summary.subtotal,
    base,
  );
});
