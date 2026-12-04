import { test, expect } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
const processes: ChildProcess[] = [];
async function launch(args: string[], env: Record<string, string>) {
  const child = spawn(process.execPath, args, {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
  });
  processes.push(child);
  const lines = createInterface({ input: child.stdout! });
  try {
    const timeout = AbortSignal.timeout(20000);
    await Promise.race([
      once(lines, "line", { signal: timeout }),
      once(child, "exit", { signal: timeout }).then(() => {
        throw new Error("Test service exited before it was ready.");
      }),
    ]);
  } finally {
    lines.close();
  }
}
test.beforeAll(async () => {
  await launch(["tests/load/ollama-fixture.mjs"], { FIXTURE_PORT: "11437" });
  await launch(["--import", "tsx", "apps/chat/src/index.ts"], {
    CHAT_PORT: "3112",
    OLLAMA_URL: "http://127.0.0.1:11437",
  });
});
test.afterAll(async () => {
  for (const child of processes.reverse()) {
    if (child.exitCode === null) {
      const exit = once(child, "exit");
      child.kill();
      await exit;
    }
  }
});
test("chat host executes catalog and cart tools through MCP and persists the thread", async ({
  request,
}) => {
  const headers = { Origin: "http://127.0.0.1:3100" };
  const session = await request.post("/shop/session", { data: {}, headers });
  expect(session.ok(), await session.text()).toBe(true);
  const answer = await request.post("http://127.0.0.1:3112/assistant/turn", {
    data: { message: "Add one waterproof pack under $100" },
    headers,
  });
  expect(answer.ok(), await answer.text()).toBe(true);
  const events = (await answer.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(events.some((e) => e.bagChanged)).toBe(true);
  expect(events.at(-1).entry.products[0].sku).toBe("summit-navy");
  const cart = await (await request.get("/shop/cart")).json();
  expect(cart.items[0].quantity).toBe(1);
  await request.post("/shop/delivery", {
    headers,
    data: {
      email: "fixture@example.test",
      address: "17 Mountain Road",
      shipping: "standard",
    },
  });
  const quoted = await request.post("http://127.0.0.1:3112/assistant/turn", {
    headers,
    data: { message: "Get my quote." },
  });
  const eventsForQuote = (await quoted.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(eventsForQuote.find((e) => e.quote).quote.total).toBe(9345);
  expect(eventsForQuote.at(-1).entry.content).toContain("total is $93.45");
  expect(eventsForQuote.at(-1).entry.content).toContain("$4.45 demo tax");
  expect(
    (await (await request.get("/assistant/history")).json()).at(-1).role,
  ).toBe("assistant");
});

test("shopper sends a message on the home page and the reply updates the same bag", async ({
  page,
}) => {
  await page.route("**/assistant/turn", async (route) => {
    const response = await route.fetch({
      url: "http://127.0.0.1:3112/assistant/turn",
    });
    await route.fulfill({ response });
  });
  await page.goto("/");
  const guide = page.locator("#shopping-guide");
  await guide
    .getByLabel("Message the field guide")
    .fill("Add one waterproof pack under $100");
  await guide.getByRole("button", { name: "Send message" }).click();
  await expect(guide.locator(".bubble.assistant")).toContainText("Ridgeline");
  await expect(
    page.getByRole("link", { name: "Bag 1", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(guide.locator(".bubble.assistant")).toContainText("Ridgeline");
  const match = guide
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "Ridgeline Rolltop" }) })
    .first();
  await expect(match.getByRole("img")).toBeVisible();
  await expect(match.locator(".match-specs")).toContainText("20 L");
  await guide
    .getByLabel("Message the field guide")
    .fill("Find a waterproof pack under $100");
  await guide.getByRole("button", { name: "Send message" }).click();
  const answer = guide.locator(".bubble.assistant").last();
  await expect(answer.locator("strong")).toHaveText("Waterproof picks");
  await expect(answer.getByRole("listitem")).toContainText("specifications");
  await answer.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/products\/ridgeline\?variant=/);
});
