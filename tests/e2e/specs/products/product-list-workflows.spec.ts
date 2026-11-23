import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { prisma } from "@/lib/db";
import { createBusinessFixture } from "../../support/business-fixture";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect
    .poll(
      () => {
        const url = new URL(page.url());
        return `${url.pathname}${url.search}`;
      },
      { timeout: 20_000 },
    )
    .toBe(callbackUrl);
}

function filterForm(page: Page) {
  return page.locator("form").filter({
    has: page.getByPlaceholder("Search name, SKU, barcode, or variant"),
  });
}

test.describe("products list workflows", () => {
  test("searches by SKU and filters by status", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-PRODUCT-LIST", 2);

    await signIn(page, "/admin/products");

    const form = filterForm(page);
    const search = form.getByPlaceholder("Search name, SKU, barcode, or variant");

    await search.fill(fx.sku);
    await form.getByRole("button", { name: "Apply", exact: true }).click();

    await expect(page).toHaveURL(/\/admin\/products\?.*q=/);
    await expect(page.getByText(fx.name, { exact: true })).toBeVisible();

    const statusSelect = form.locator("select").first();

    await statusSelect.selectOption("DRAFT");
    await form.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(page.getByText(fx.name, { exact: true })).toHaveCount(0);

    await statusSelect.selectOption("PUBLISHED");
    await form.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(page.getByText(fx.name, { exact: true })).toBeVisible();
  });

  test("archives and restores a product through the admin list", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-PRODUCT-ARCHIVE", 1);

    await signIn(page, `/admin/products?q=${encodeURIComponent(fx.sku)}`);
    await expect(page.getByText(fx.name, { exact: true })).toBeVisible();

    const row = page.locator("article").filter({ hasText: fx.name }).first();

    await row.getByRole("button", { name: "Archive", exact: true }).click();

    await expect(page).toHaveURL(/operation=archived/, { timeout: 20_000 });
    await expect(page.getByRole("status")).toContainText("Product archived");

    await expect
      .poll(async () => {
        const product = await prisma.product.findUniqueOrThrow({
          where: { id: fx.productId },
        });
        return { status: product.status, deleted: Boolean(product.deletedAt) };
      })
      .toEqual({ status: "ARCHIVED", deleted: true });

    await page.goto(`/admin/products?archived=1&q=${encodeURIComponent(fx.sku)}`);
    await expect(page.getByText(fx.name, { exact: true })).toBeVisible();

    const archivedRow = page.locator("article").filter({ hasText: fx.name }).first();
    await archivedRow.getByRole("button", { name: "Restore", exact: true }).click();

    await expect(page).toHaveURL(/operation=restored/, { timeout: 20_000 });
    await expect(page.getByRole("status")).toContainText("Product restored");

    await expect
      .poll(async () => {
        const product = await prisma.product.findUniqueOrThrow({
          where: { id: fx.productId },
        });
        return { deleted: product.deletedAt, status: product.status };
      })
      .toEqual({ deleted: null, status: "PUBLISHED" });
  });

  test("paginates product results without losing the search query", async ({ page }) => {
    const prefix = `E2E-PAGE-${randomUUID().slice(0, 8).toUpperCase()}`;
    const ids: string[] = [];

    try {
      for (let index = 0; index < 21; index += 1) {
        const product = await prisma.product.create({
          data: {
            name: `${prefix} Product ${String(index).padStart(2, "0")}`,
            slug: `${prefix.toLowerCase()}-${index}`,
            baseSku: `${prefix}-${index}`,
            status: "DRAFT",
          },
        });
        ids.push(product.id);
      }

      await signIn(page, `/admin/products?q=${encodeURIComponent(prefix)}`);

      const next = page.getByRole("link", { name: "Next", exact: true });
      await expect(next).toBeVisible();
      await next.click();

      await expect
        .poll(() => {
          const url = new URL(page.url());
          return {
            pathname: url.pathname,
            q: url.searchParams.get("q"),
            page: url.searchParams.get("page"),
          };
        })
        .toEqual({
          pathname: "/admin/products",
          q: prefix,
          page: "2",
        });

      await expect(
        page.getByRole("link", { name: "Previous", exact: true }),
      ).toBeVisible();
    } finally {
      if (ids.length) {
        await prisma.product.deleteMany({ where: { id: { in: ids } } });
      }
    }
  });
});
