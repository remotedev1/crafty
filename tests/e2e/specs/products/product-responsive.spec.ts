import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`),
    { timeout: 20_000 },
  );
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(false);
}

test.describe("products responsive admin UI", () => {
  test("product list is usable at a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/products");

    await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
    await expect(
      page.getByPlaceholder("Search name, SKU, barcode, or variant"),
    ).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("new product form is usable at a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/products/new");

    await expect(page.getByRole("heading", { name: "Create product", exact: true })).toBeVisible();
    await expect(page.getByLabel(/Product name/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Create product", exact: true })).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("product list and form render at desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, "/admin/products");

    await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add product", exact: true })).toBeVisible();

    await page.goto("/admin/products/new");
    await expect(page.getByText("Product identity", { exact: true })).toBeVisible();
    await expect(page.getByText("Variants and pricing", { exact: true })).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });
});
