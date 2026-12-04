import { test, expect } from "@playwright/test";
process.loadEnvFile(".env");
test("a shopper completes a simulated purchase inside the chat panel", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Add Ridgeline Rolltop to bag" })
    .click();
  await expect(
    page.getByText("Ridgeline Rolltop added to bag").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ask the field guide" }).click();
  await page.getByRole("button", { name: "View bag and checkout" }).click();
  const recipient = "browser-" + crypto.randomUUID() + "@example.test";
  await page.getByLabel("Email", { exact: true }).fill(recipient);
  await page.getByLabel("Delivery address").fill("17 Mountain Road");
  await page.getByRole("button", { name: "Review total" }).click();
  await expect(page.getByText("Total in USD")).toContainText("$93.45");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Approve payment" }).click();
  const guide = page.locator("#shopping-guide");
  await expect(guide.locator(".checkout-receipt")).toContainText("paid");
  await expect(
    guide.getByRole("heading", { name: "Recent orders" }),
  ).toHaveCount(0);
  await page.reload();
  await page.getByRole("link", { name: /^Bag / }).click();
  await expect(
    page.getByRole("heading", { name: "Recent orders" }),
  ).toBeVisible();
  await expect(page.locator(".order")).toContainText("paid");
  const [order] = await (await page.request.get("/shop/orders")).json();
  await page.goto("/staff");
  await page.getByLabel("Local staff key").fill(process.env.STAFF_KEY!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page
    .getByRole("navigation", { name: "Staff navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
  await page
    .locator("summary")
    .filter({ hasText: order.id.slice(0, 8) })
    .click();
  const fulfillment = page.locator("details[open]").filter({
    has: page.locator("summary").filter({ hasText: order.id.slice(0, 8) }),
  });
  await fulfillment.getByLabel("Carrier", { exact: true }).fill("Trail Post");
  await fulfillment.getByLabel("Tracking number").fill("FIELD-TEST");
  await fulfillment.getByRole("button", { name: "Mark shipped" }).click();
  await expect(
    page.locator("summary").filter({ hasText: order.id.slice(0, 8) }),
  ).toContainText("shipped");
  let shipmentId = "";
  await expect
    .poll(
      async () => {
        const mail = await (
          await page.request.get("http://127.0.0.1:58025/api/v1/search", {
            params: { query: "to:" + recipient },
          })
        ).json();
        shipmentId =
          mail.messages.find(
            (m: { Subject: string }) => m.Subject === "Your gear has shipped",
          )?.ID ?? "";
        return Boolean(shipmentId);
      },
      { timeout: 25000 },
    )
    .toBe(true);
  const shipment = await (
    await page.request.get(
      "http://127.0.0.1:58025/api/v1/message/" + shipmentId,
    )
  ).json();
  const trackingLink = shipment.Text.match(
    /http:\/\/127\.0\.0\.1:3100\/track\/[a-f0-9-]+/,
  )?.[0];
  expect(trackingLink).toBeTruthy();
  await page.goto(trackingLink);
  await expect(page.getByText("Trail Post · FIELD-TEST")).toBeVisible();
});
test("mobile category and dedicated product navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Category", { exact: true }).selectOption("Hydration");
  await expect(page.locator("#catalog article")).toHaveCount(1);
  await page.getByRole("link", { name: "Mesa Canteen", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Mesa Canteen", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
