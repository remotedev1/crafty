import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { prisma } from "@/lib/db";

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

test.describe("product create and edit", () => {
  test("creates a draft product and persists its default variant", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toUpperCase();
    const name = `E2E Product ${suffix}`;
    const expectedBaseSku = `E2E-PRODUCT-${suffix}`;
    const variantSku = `E2E-${suffix}-DEFAULT`;

    await signIn(page, "/admin/products/new");

    await page.getByLabel(/Product name/).fill(name);

    await expect(page.getByLabel(/URL slug/)).toHaveValue(`e2e-product-${suffix.toLowerCase()}`);
    await expect(page.getByLabel(/Base SKU/)).toHaveValue(expectedBaseSku);

    await page.getByLabel("SKU", { exact: true }).fill(variantSku);
    await page.getByLabel(/Selling price/).fill("1299.00");
    await page.getByLabel("Short description", { exact: true }).fill("E2E product description");

    await page.getByRole("button", { name: "Create product", exact: true }).click();

    await expect(page).toHaveURL(/\/admin\/products\/[^/]+\/edit\?created=1$/, {
      timeout: 30_000,
    });
    await expect(page.getByRole("status")).toContainText("Product created");

    const created = await prisma.product.findUniqueOrThrow({
      where: { baseSku: expectedBaseSku },
      include: { variants: true },
    });

    expect(created.name).toBe(name);
    expect(created.status).toBe("DRAFT");
    expect(created.shortDescription).toBe("E2E product description");
    expect(created.variants).toHaveLength(1);
    expect(created.variants[0]?.sku).toBe(variantSku);
    expect(created.variants[0]?.priceInPaise).toBe(129900);
    expect(created.variants[0]?.isDefault).toBe(true);
  });

  test("shows server validation errors without creating a product", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toUpperCase();
    const name = `E2E Invalid ${suffix}`;
    const baseSku = `E2E-INVALID-${suffix}`;

    await signIn(page, "/admin/products/new");

    await page.getByLabel(/Product name/).fill(name);
    await page.getByLabel(/Base SKU/).fill(baseSku);

    // Leave the default variant SKU and price empty.
    await page.getByRole("button", { name: "Create product", exact: true }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Product not saved" })).toBeVisible();
    await expect(page.locator("[data-field-error=true]").first()).toBeVisible();

    expect(await prisma.product.count({ where: { baseSku } })).toBe(0);
  });

  test("edits a product and persists the new values", async ({ page }) => {
    test.setTimeout(60_000);
    const suffix = randomUUID().slice(0, 8).toUpperCase();
    const product = await prisma.product.create({
      data: {
        name: `E2E Edit ${suffix}`,
        slug: `e2e-edit-${suffix.toLowerCase()}`,
        baseSku: `E2E-EDIT-${suffix}`,
        shortDescription: "Before edit",
        status: "DRAFT",
        variants: {
          create: {
            name: "Default",
            sku: `E2E-EDIT-${suffix}-SKU`,
            priceInPaise: 50000,
            status: "ACTIVE",
            isDefault: true,
          },
        },
      },
    });

    await signIn(page, `/admin/products/${product.id}/edit`);

    const shortDescriptionField = page.getByRole("textbox", {
      name: "Short description",
      exact: true,
    });
    await expect(shortDescriptionField).toBeVisible({ timeout: 30_000 });
    await shortDescriptionField.fill("After edit");
    await page.getByRole("checkbox", { name: /^Featured product/ }).check();
    await page.getByRole("button", { name: "Save product", exact: true }).click();

    await expect(page).toHaveURL(
      new RegExp(`/admin/products/${product.id}/edit\\?saved=1$`),
      { timeout: 30_000 },
    );
    await expect(page.getByRole("status")).toContainText("Changes saved");

    const updated = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(updated.shortDescription).toBe("After edit");
    expect(updated.isFeatured).toBe(true);
  });
});
