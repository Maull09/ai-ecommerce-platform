import { test, expect } from "@playwright/test";

test("filter, sort, compare two pack sizes and revisit gear on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByLabel("Order by")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Compare variant" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Compare gear", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Compare variant" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Order by").selectOption("price-asc");
  await expect(page.locator("#catalog article").first()).toContainText(
    "Ember Camp Mug",
  );
  await page.getByLabel("Order by").selectOption("price-desc");
  await expect(page.locator("#catalog article").first()).toContainText(
    "Juniper Dome Tent",
  );
  await page.getByLabel("Capacity (liters)").fill("20");
  await page.getByLabel("Laptop fit").selectOption("15");
  await page.getByLabel("Waterproof shell").check();
  await page.getByLabel("In stock only").check();
  await expect(page.locator("#catalog article")).toHaveCount(1);
  const box = page.getByLabel("Search gear");
  await box.fill("ridg");
  await expect(
    page.getByRole("list", { name: "Search suggestions" }),
  ).toBeVisible();
  await box.press("ArrowDown");
  await page.keyboard.press("Enter");
  const panel = page.getByRole("main");
  const product = page.getByRole("main");
  await expect(
    product.getByRole("heading", { name: "Ridgeline Rolltop" }),
  ).toBeVisible();
  await expect(
    product.getByRole("heading", { name: "Size and fit guide" }),
  ).toBeVisible();
  await expect(product.getByText(/Torso 40–48 cm/).first()).toBeVisible();
  await expect(product).toContainText("40–48 cm");
  await product
    .getByRole("button", { name: "Compare variant", exact: true })
    .click();
  await expect(page).toHaveURL(/\/compare$/);
  await page.goBack();
  await product.locator(".variant-picks a").filter({ hasText: "28 L" }).click();
  await product
    .getByRole("button", { name: "Compare variant", exact: true })
    .click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(panel.getByRole("table")).toContainText("16 inches");
  await expect(panel.getByRole("table")).toContainText("15 inches");
  await page.keyboard.press("Escape");
  await page.goto("/");
  const recent = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Recently viewed" }) })
    .last();
  await expect(
    recent.getByRole("button", { name: "Ridgeline Rolltop", exact: true }),
  ).toHaveCount(1);
  await box.fill("hyd");
  await page.getByRole("button", { name: "Hydration category" }).click();
  await expect(page.locator("#catalog article")).toHaveCount(1);
  await expect(page.locator("#catalog article")).toContainText("Mesa Canteen");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("a customer saves an address, purchases, reviews and buys again from another session", async ({
  page,
  browser,
}) => {
  const email = "shopper-" + crypto.randomUUID() + "@example.test",
    password = "local-test-walking";
  await page.goto("/");
  await page.getByRole("button", { name: "Add Ember Camp Mug to bag" }).click();
  await page.getByRole("link", { name: /^Account(?:,|$)/ }).click();
  await expect(page).toHaveURL(/\/account$/);
  let panel = page.getByRole("main");
  await panel.getByRole("button", { name: "Create an account" }).click();
  await panel.getByLabel("Email", { exact: true }).fill(email);
  await panel.getByLabel("Profile name (optional)").fill("Mira");
  await panel.getByLabel("Password").fill(password);
  await panel
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("link", { name: "Account, Mira" })).toBeVisible();
  await panel.getByRole("button", { name: "Profile & security" }).click();
  await panel.getByLabel("Profile name", { exact: true }).fill("Mira Trail");
  await panel.getByRole("button", { name: "Save profile name" }).click();
  await expect(
    page.getByRole("link", { name: "Account, Mira Trail" }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Addresses", exact: true }).click();
  await panel.getByLabel("New delivery address").fill("18 Valley Road");
  await panel.getByRole("button", { name: "Save address" }).click();
  await panel.getByRole("button", { name: "Use for checkout" }).click();
  await expect(page).toHaveURL(/\/bag$/);
  panel = page.getByRole("main");
  await expect(panel.getByLabel("Delivery address")).toHaveValue(
    "18 Valley Road",
  );
  await panel.getByRole("button", { name: "Review total" }).click();
  await panel.getByRole("button", { name: "Continue to payment" }).click();
  await panel.getByRole("button", { name: "Approve payment" }).click();
  await expect(panel.locator(".order")).toContainText("paid");
  const device = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
  try {
    const next = await device.newPage();
    await next.goto("/");
    await next.getByRole("link", { name: /^Account(?:,|$)/ }).click();
    panel = next.getByRole("main");
    await panel.getByLabel("Email", { exact: true }).fill(email);
    await panel.getByLabel("Password").fill(password);
    await panel.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      next.getByRole("link", { name: "Account, Mira Trail" }),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Addresses", exact: true }).click();
    await expect(panel).toContainText("18 Valley Road");
    await panel.getByRole("button", { name: "Orders", exact: true }).click();
    await panel.getByRole("button", { name: "Buy again" }).click();
    await expect(panel.getByRole("status")).toContainText("Ember Camp Mug");
    await next.getByRole("link", { name: "Continue shopping" }).click();
    await next
      .locator(".grid")
      .getByRole("link", { name: "Ember Camp Mug", exact: true })
      .click();
    await expect(
      next.getByRole("heading", { name: "Ratings and reviews" }),
    ).toBeVisible();
    await next.getByLabel("Your rating").selectOption("5");
    await next.getByLabel("Your review").fill("Fits in my trail kitchen.");
    await next.getByRole("button", { name: "Save review" }).click();
    await expect(next.getByRole("blockquote").first()).toContainText(
      "Fits in my trail kitchen.",
    );
    await next.keyboard.press("Escape");
    await next.getByRole("link", { name: /^Account(?:,|$)/ }).click();
    await panel.getByRole("button", { name: "Sign out" }).click();
    await expect(
      panel.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(panel).not.toContainText("18 Valley Road");
  } finally {
    await device.close();
  }
});
