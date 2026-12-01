import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("decline, duplicate notification and delayed settlement", async ({
  request,
}) => {
  const origin = "http://127.0.0.1:3100";
  const post = async (path: string, data: unknown) => {
    const reply = await request.post(path, {
      data,
      headers: { Origin: origin },
    });
    expect(reply.ok(), await reply.text()).toBe(true);
    return reply.json();
  };
  await post("/shop/session", {});
  await post("/shop/delivery", {
    email: "recover-" + randomUUID() + "@example.test",
    address: "41 Test Street",
    shipping: "standard",
  });
  const stock = async () =>
    (await (await request.get("/shop/product/mesa")).json()).find(
      (v: { sku: string }) => v.sku === "canteen-rust",
    ).available as number;
  const before = await stock();
  async function reserve() {
    const cart = await (await request.get("/shop/cart")).json();
    await post("/shop/cart", {
      sku: "canteen-rust",
      quantity: 1,
      requestId: randomUUID(),
      version: cart.version,
    });
    const quote = await post("/shop/quote", {});
    const order = await post("/shop/checkout", { quoteId: quote.id });
    expect((await post("/shop/checkout", { quoteId: quote.id })).id).toBe(
      order.id,
    );
    return order;
  }
  const first = await reserve();
  expect(await stock()).toBe(before - 1);
  for (let i = 0; i < 2; i++)
    await post("/sim/action", { access: first.access, action: "decline" });
  expect(await stock()).toBe(before);
  const second = await reserve();
  await post("/sim/action", { access: second.access, action: "delay" });
  await expect
    .poll(
      async () =>
        (await (await request.get("/shop/orders")).json()).find(
          (o: { id: string }) => o.id === second.id,
        )?.status,
      { timeout: 18000 },
    )
    .toBe("paid");
  expect(await stock()).toBe(before - 1);
});
