import { test, expect } from "@playwright/test";
process.loadEnvFile(".env");
test("full catalog photos, a shared wishlist, a bundle and a gift quote", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  const photo = page.locator(".photo img").first();
  await expect(photo).toBeVisible();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await expect
      .poll(() => photo.evaluate((img) => getComputedStyle(img).objectFit))
      .toBe("contain");
  }
  await page.request.post("/shop/session", {
    headers: { origin: "http://127.0.0.1:3100" },
    data: {},
  });
  const register = await page.request.post("/shop/account/register", {
    headers: { origin: "http://127.0.0.1:3100" },
    data: {
      email: "wish-" + crypto.randomUUID() + "@example.test",
      password: "local-wishlist-test",
    },
  });
  expect(register.ok()).toBe(true);
  await page.goto("/?product=delta&variant=delta-hand");
  await page.getByRole("button", { name: "Save to wishlist" }).click();
  await expect(page.getByText("Saved to your account wishlist.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: /^Account(?:,|$)/ }).click();
  await page.getByRole("button", { name: "Wishlist", exact: true }).click();
  await expect(page.locator(".saved-item img")).toBeVisible();
  await expect(page.locator(".saved-item")).toContainText("Accessories");
  await expect(page.locator(".customer-workspace details")).toHaveCount(0);
  await page.getByRole("button", { name: "Create read-only link" }).click();
  const link = await page.getByLabel("Read-only wishlist link").inputValue();
  const viewer = await browser.newContext();
  try {
    const shared = await viewer.newPage();
    await shared.goto(link);
    await expect(
      shared.getByRole("link", { name: /Delta Camp Towel/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Turn off sharing" }).click();
    await expect(page.getByLabel("Read-only wishlist link")).toHaveCount(0);
    await shared.reload();
    await expect(shared.getByRole("heading", { name: "404" })).toBeVisible();
  } finally {
    await viewer.close();
  }
  await page.keyboard.press("Escape");
  await page.goto("/#bundles");
  await expect(
    page.getByRole("heading", { name: /Shop gear bundles/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add Trail cooking kit to bag" })
    .click();
  await expect(page.getByText("Kit added to your bag.")).toBeVisible();
  await page.getByRole("link", { name: /^Bag / }).click();
  await page.getByLabel("Email", { exact: true }).fill("gift@example.test");
  await page.getByLabel("Delivery address").fill("12 Demo Valley Road");
  await page.getByLabel(/Gift wrapping/).check();
  await page
    .getByLabel("Gift message (optional)")
    .fill("For your next campout.");
  await page.getByRole("button", { name: "Review total" }).click();
  await expect(page.locator(".review")).toContainText("Gift wrapping $4");
  await page.getByLabel(/Gift wrapping/).uncheck();
  await expect(page.getByLabel("Gift message (optional)")).toHaveCount(0);
  await page.getByRole("button", { name: "Review total" }).click();
  await expect(page.locator(".review")).not.toContainText("Gift wrapping");
  await page.getByText("Gift wrapping", { exact: true }).click();
  await expect(page.getByLabel("Gift message (optional)")).toHaveValue(
    "For your next campout.",
  );
  await page.getByRole("button", { name: "Review total" }).click();
  await expect(page.locator(".review")).toContainText("For your next campout.");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Approve payment" }).click();
  await expect(page.locator(".order").first()).toContainText("paid");
  const [order] = await (await page.request.get("/shop/orders")).json();
  await expect(
    page.getByRole("heading", { name: "Order support" }),
  ).toBeVisible();
  await expect(page.locator(".order-products li").first()).toContainText("Qty");
  await page
    .getByLabel("Message about this order")
    .fill("Can you confirm that a gift slip is included?");
  await page.getByRole("button", { name: "Send support message" }).click();
  await expect(
    page
      .getByRole("list")
      .getByText("Can you confirm that a gift slip is included?"),
  ).toBeVisible();
  const staff = await page.context().newPage();
  await staff.goto("/staff");
  await staff.getByLabel("Local staff key").fill(process.env.STAFF_KEY!);
  await staff.getByRole("button", { name: "Sign in", exact: true }).click();
  const navigation = staff.getByRole("navigation", {
    name: "Staff navigation",
  });
  await navigation
    .getByRole("button", { name: "Promotions", exact: true })
    .click();
  await expect(
    staff.locator(".promo-code").filter({ hasText: "TRAIL10" }),
  ).toBeVisible();
  await navigation
    .getByRole("button", { name: "Work queue", exact: true })
    .click();
  const ticket = staff
    .locator(".queue-record")
    .filter({ hasText: order.id.slice(0, 8) })
    .filter({ hasText: "Support ticket" });
  await expect(ticket.locator(".dashboard-lines img").first()).toBeVisible();
  await ticket
    .getByRole("button", { name: "Open ticket conversation" })
    .click();
  await expect(
    staff.getByText("Can you confirm that a gift slip is included?"),
  ).toBeVisible();
  await expect(
    staff.locator(".staff-content details, .staff-content select"),
  ).toHaveCount(0);
  await staff
    .getByRole("navigation", { name: "Staff navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
  await staff.getByLabel("Order reference", { exact: true }).fill(order.id);
  await staff
    .getByRole("button", { name: "Search orders", exact: true })
    .click();
  await expect(
    staff.getByLabel("Order reference", { exact: true }),
  ).toHaveAttribute("value", order.id);
  const reference = staff
    .locator(".staff-order")
    .filter({ hasText: order.id.slice(0, 8) });
  await expect(reference.locator(".gear-thumb").first()).toBeVisible();
  const [slip] = await Promise.all([
    staff.waitForEvent("popup"),
    staff.getByRole("link", { name: "Open printable gift slip" }).click(),
  ]);
  await expect(slip.getByText("For your next campout.")).toBeVisible();
  await expect(slip.locator("main")).not.toContainText("$");
  await slip.close();
  await staff.bringToFront();

  await staff
    .getByRole("button", { name: "Issue full simulated refund" })
    .click();
  await expect(reference).toContainText("refunded");
  await staff.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(staff.getByLabel("Local staff key")).toBeVisible();
  expect((await staff.request.get("/shop/staff/state")).status()).toBe(401);
});

test("individual catalog staff can sign in to their role workspace", async ({
  page,
}) => {
  const login = "catalog-" + crypto.randomUUID().slice(0, 8);
  const password = crypto.randomUUID();
  const headers = { origin: "http://127.0.0.1:3100" };
  expect(
    (
      await page.request.post("/shop/staff/login", {
        headers,
        data: { password: process.env.STAFF_KEY },
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post("/shop/staff/accounts", {
        headers,
        data: { login, password, role: "catalog" },
      })
    ).ok(),
  ).toBe(true);
  await page.request.post("/shop/staff/logout", { headers, data: {} });
  await page.goto("/staff");
  await page.getByRole("radio", { name: "Staff account" }).check();
  await page.getByLabel("Staff login").fill(login);
  await page.getByLabel("Staff password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  const nav = page.getByRole("navigation", { name: "Staff navigation" });
  await expect(nav).toBeVisible();
  await expect(
    nav.getByRole("button", { name: "Orders", exact: true }),
  ).toHaveCount(0);
  await nav.getByRole("button", { name: "Catalog", exact: true }).click();
  await expect(page.locator(".inventory-row").first()).toBeVisible();
});
