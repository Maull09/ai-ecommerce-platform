import { test, expect } from "@playwright/test";
test("compare persists across product pages and excludes unrelated categories", async ({
  page,
}) => {
  await page.goto("/products/rill?variant=rill-500");
  await expect(
    page.getByRole("heading", { name: "Rill Folding Bowl", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Compare variant", exact: true })
    .click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(
    page.getByRole("table").getByRole("img", { name: /Rill Folding Bowl/ }),
  ).toBeVisible();
  await page.goto("/products/juniper?variant=juniper-forest-2p");
  await page
    .getByRole("button", { name: "Compare variant", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Start a Shelter comparison" }),
  ).toBeVisible();
  await expect(page.getByRole("table")).not.toContainText("Juniper Dome Tent");
  await page.getByRole("button", { name: "Keep current selection" }).click();
  await page.goto("/products/alder?variant=alder-1l");
  await page
    .getByRole("button", { name: "Compare variant", exact: true })
    .click();
  await expect(page).toHaveURL(/\/compare$/);
  await page.reload();
  const table = page.getByRole("table");
  await expect(table).toContainText("Camp kitchen");
  await expect(table).toContainText("Capacity");
  await expect(table).not.toContainText("Laptop fit");
  await expect(table).toContainText("Rill Folding Bowl");
  await expect(table).toContainText("Alder Cook Pot");
});

test("home collections lead to product details and the dedicated bag", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".hero h1")).toContainText("long way.");
  await expect(page.locator("footer a[href='/staff']")).toHaveCount(0);
  expect(
    await page
      .locator("#deals, #shopping-guide, #popular, #bundles, #catalog")
      .evaluateAll((nodes) => nodes.map((node) => node.id)),
  ).toEqual(["deals", "popular", "bundles", "shopping-guide", "catalog"]);
  await expect(
    page.locator("#shopping-guide").getByLabel("Message the field guide"),
  ).toBeVisible();
  await expect(page.locator("#deals .flash-clock").first()).toContainText(
    "Flash sale ends in",
  );
  await expect(
    page.getByRole("link", { name: /Compare selected/ }),
  ).toHaveCount(0);
  const deal = page.locator("#deals article").first();
  await expect(deal).toContainText("sold");
  await deal.locator(".producttitle a").click();
  await expect(page.locator("main h2").last()).toHaveText(
    "Ratings and reviews",
  );
  await expect(
    page.getByRole("heading", { name: "Specifications", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Variant specifications" }),
  ).toBeVisible();
  await expect(page.getByLabel("Question about this variant")).toBeVisible();
  await page.getByRole("button", { name: "Buy now" }).click();
  await expect(page).toHaveURL(/\/bag$/);
  await page.reload();
  await expect(page.locator("main .bag .bagline").first()).toBeVisible();
});

test("choose and remove variants directly on compare", async ({ page }) => {
  await page.goto("/compare");
  await page
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("Camp kitchen");
  for (const sku of ["rill-500", "alder-1l"]) {
    await page
      .getByRole("combobox", { name: "Product variant", exact: true })
      .selectOption(sku);
    await page.getByRole("button", { name: "Add to comparison" }).click();
  }
  await expect(page.getByRole("table")).toContainText("Rill Folding Bowl");
  await expect(page.getByRole("table")).toContainText("Alder Cook Pot");
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Category", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("Lighting");
  await page
    .getByRole("combobox", { name: "Product variant", exact: true })
    .selectOption("beacon-charcoal-200");
});
