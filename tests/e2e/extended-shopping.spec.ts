import { test, expect, type APIRequestContext } from "@playwright/test";
process.loadEnvFile(".env");
const origin = "http://127.0.0.1:3100";
async function mail(
  request: APIRequestContext,
  email: string,
  subject: string,
) {
  const inbox = "http://127.0.0.1:58025/api/v1";
  let id = "";
  await expect
    .poll(
      async () => {
        const result = await (
          await request.get(inbox + "/search", {
            params: { query: "to:" + email },
          })
        ).json();
        id =
          result.messages.find(
            (m: { Subject: string }) => m.Subject === subject,
          )?.ID ?? "";
        return id;
      },
      { timeout: 20000 },
    )
    .not.toBe("");
  return (await (await request.get(inbox + "/message/" + id)).json())
    .Text as string;
}
test("a multiword category link opens gear with its local product photos", async ({
  page,
}) => {
  await page.goto("/category/Sleep%20systems");
  await expect(
    page.getByRole("heading", { name: "Sleep systems", exact: true }),
  ).toBeVisible();
  const card = page
    .locator("#catalog article")
    .filter({ hasText: "Bracken Sleeping Bag" });
  await expect(card).toBeVisible();
  await expect
    .poll(() =>
      card.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test("verification and reset links arrive in the inbox and work in a fresh browser", async ({
  page,
  browser,
}) => {
  const email = "links-" + crypto.randomUUID() + "@example.test";
  await page.goto("/");
  await page.getByRole("link", { name: "Account", exact: true }).click();
  const panel = page.getByRole("main");
  await panel.getByRole("button", { name: "Create an account" }).click();
  await panel.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await panel.getByLabel("Password", { exact: true }).fill("old-local-pass");
  await panel
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  const verify = await mail(page.request, email, "Verify your Fieldwork email");
  const other = await browser.newContext({ baseURL: origin });
  try {
    const verification = await other.newPage();
    await verification.goto(verify.match(/http:\/\/\S+/)![0]);
    await verification.getByRole("button", { name: "Confirm email" }).click();
    await expect(
      verification.getByText("Your email is verified."),
    ).toBeVisible();
    await verification.goto("/");
    await verification
      .getByRole("link", { name: "Account", exact: true })
      .click();
    await verification.getByText("Forgot password?").click();
    await verification.getByLabel("Account email").fill(email);
    await verification.getByRole("button", { name: "Send reset link" }).click();
    await expect(
      verification.getByText(
        "If that account exists, a link will arrive in the local inbox.",
      ),
    ).toBeVisible();
    const reset = await mail(
      page.request,
      email,
      "Reset your Fieldwork password",
    );
    await verification.goto(reset.match(/http:\/\/\S+/)![0]);
    await verification.getByLabel("New password").fill("new-local-password");
    await verification
      .getByRole("button", { name: "Set new password" })
      .click();
    await expect(verification.getByText(/Password changed/)).toBeVisible();
    const profile = await (await page.request.get("/shop/account")).json();
    expect(profile.email).toBeNull();
  } finally {
    await other.close();
  }
});
test("a shared variant, gallery and category lead to a question and staff handoff", async ({
  page,
}) => {
  const question = "Does the sleeve close? " + crypto.randomUUID(),
    excerpt = "Please help choose a pack. " + crypto.randomUUID();
  await page.goto("/?product=ridgeline&variant=summit-large");
  const panel = page.locator("#shopping-guide");
  await expect(page).toHaveURL(/\/products\/ridgeline\?variant=summit-large$/);
  await expect(
    page.locator(".variant-picks [aria-current=true]"),
  ).toContainText("28 L");
  await page
    .getByRole("button", { name: "Padded laptop sleeve", exact: true })
    .click();
  await expect(page.getByAltText("Padded laptop sleeve")).toBeVisible();
  await page.getByRole("button", { name: "Zoom photo" }).click();
  await expect(
    page.getByRole("heading", { name: "Product questions and answers" }),
  ).toBeVisible();
  await page.getByLabel("Question about this variant").fill(question);
  await page.getByRole("button", { name: "Ask a question" }).click();
  await expect(page.getByText(question)).toBeVisible();
  await page.goto("/category/Packs");
  await expect(
    page.getByRole("heading", { name: "Packs", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Category", { exact: true }).selectOption("All gear");
  await page.getByLabel("Search gear").fill("dlta");
  await expect(
    page.getByRole("button", { name: "Did you mean delta?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Closest products" }),
  ).toContainText("Delta Camp Towel");
  await expect(page.getByLabel("Search gear")).toHaveValue("dlta");
  await page.getByLabel("Search gear").fill("cantenn");
  await page.getByRole("button", { name: /Did you mean canteen/ }).click();
  await expect(page.locator("#catalog article").first()).toContainText(
    "Canteen",
  );
  await page.getByRole("button", { name: "Ask the field guide" }).click();
  await page.getByText("Contact store staff").click();
  await page.getByLabel("Preview and edit").fill(excerpt);
  await page.getByRole("button", { name: "Send to staff" }).click();
  await expect(panel.getByText(excerpt, { exact: true })).toBeVisible();
  const staff = await page.context().newPage();
  await staff.goto("/staff");
  await staff.getByLabel("Local staff key").fill(process.env.STAFF_KEY!);
  await staff.getByRole("button", { name: "Sign in" }).click();
  await staff
    .getByRole("navigation", { name: "Staff navigation" })
    .getByRole("button", { name: "Customer requests", exact: true })
    .click();
  for (const [text, reply] of [
    [question, "It closes with a tab."],
    [excerpt, "Try the 20 L pack."],
  ]) {
    const task = staff
      .locator("details")
      .filter({ has: staff.locator("summary").filter({ hasText: text }) });
    await task.locator("summary").click();
    await task.getByLabel("Staff reply").fill(reply);
    await task.getByRole("button", { name: "Send reply" }).click();
    await expect(task).toHaveCount(0);
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Ask the field guide" }).click();
  await page.getByText("Contact store staff").click();
  await expect(panel.getByText("Try the 20 L pack.")).toBeVisible();
  await page.goto("/?product=ridgeline&variant=summit-large");
  await expect(
    page.getByRole("heading", { name: "Product questions and answers" }),
  ).toBeVisible();
  await expect(page.getByText("It closes with a tab.").first()).toBeVisible();
});
test("pickup quote shows the discount, ETA, receipt and collection timeline", async ({
  page,
}) => {
  const email = "pickup-" + crypto.randomUUID() + "@example.test";
  await page.goto("/");
  await page.getByRole("button", { name: "Add Traverse Sling to bag" }).click();
  await page.getByRole("link", { name: /^Bag / }).click();
  const panel = page.getByRole("main");
  await panel.getByLabel("Email", { exact: true }).fill(email);
  await panel
    .getByRole("combobox", { name: "Shipping", exact: true })
    .selectOption("pickup");
  await panel.getByLabel("Pickup location").selectOption("Fieldwork Trailhead");
  await panel.getByLabel("Promotion code").fill("TRAIL10");
  await panel.getByRole("button", { name: "Review total" }).click();
  await expect(panel.getByText(/TRAIL10 savings/)).toContainText("4.90");
  await expect(panel.getByText(/Estimated pickup/)).toContainText(
    "Fieldwork Trailhead",
  );
  await panel.getByRole("button", { name: "Continue to payment" }).click();
  await panel.getByRole("button", { name: "Approve payment" }).click();
  await expect(panel.locator(".order")).toContainText("paid");
  const [order] = await (await page.request.get("/shop/orders")).json();
  const staff = await page.context().newPage();
  await staff.goto("/staff");
  await staff.getByLabel("Local staff key").fill(process.env.STAFF_KEY!);
  await staff.getByRole("button", { name: "Sign in" }).click();
  await staff
    .getByRole("navigation", { name: "Staff navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
  const row = staff.locator("details").filter({
    has: staff.locator("summary").filter({ hasText: order.id.slice(0, 8) }),
  });
  await row.locator("summary").click();
  await row.getByRole("button", { name: "Mark ready" }).click();
  await expect(row).toContainText("ready");
  expect(
    await mail(page.request, email, "Your order is ready for pickup"),
  ).toContain("Fieldwork Trailhead");
  await row.getByRole("button", { name: "Mark collected" }).click();
  await expect(row).toContainText("collected");
  await page.reload();
  await page.getByRole("link", { name: /^Bag / }).click();
  await expect(
    panel.getByRole("heading", { name: "Order timeline" }),
  ).toBeVisible();
  await expect(
    panel
      .locator(".order-timeline [aria-current=step]")
      .getByText("Collected", { exact: true })
      .last(),
  ).toBeVisible();
});
