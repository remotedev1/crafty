import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { prisma } from "@/lib/db";
import { createCsv } from "@/modules/imports/csv";
import { PRODUCT_IMPORT_REQUIRED_HEADERS } from "@/modules/imports/constants";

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

function validCsv(baseSku: string, variantSku: string) {
  return createCsv(PRODUCT_IMPORT_REQUIRED_HEADERS, [
    [`E2E Import ${baseSku}`, baseSku, "Default", variantSku, "499.00"],
  ]);
}

async function cleanupJob(jobId?: string) {
  if (!jobId) return;

  const rows = await prisma.productImportRow.findMany({
    where: { jobId },
    select: { productId: true },
  });
  const productIds = rows.flatMap((row) => (row.productId ? [row.productId] : []));

  await prisma.productImportJob.deleteMany({ where: { id: jobId } });

  if (productIds.length) {
    await prisma.productLabelAssignment.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productTag.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productColor.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productMaterial.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productCollection.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.productCategory.deleteMany({ where: { productId: { in: productIds } } });

    const variants = await prisma.productVariant.findMany({
      where: { productId: { in: productIds } },
      select: { id: true },
    });
    const variantIds = variants.map((row) => row.id);
    if (variantIds.length) {
      await prisma.inventoryItem.deleteMany({ where: { variantId: { in: variantIds } } });
    }
    await prisma.productVariant.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  }
}

test.describe("Batch Imports", () => {
  test("protects the imports page and exposes the CSV template to Super Admin", async ({
    page,
  }) => {
    await page.goto("/admin/imports");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/, { timeout: 15_000 });

    await signIn(page, "/admin/imports");
    await expect(page.getByRole("heading", { name: "Product imports", exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Download CSV template", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Product CSV", { exact: true })).toBeVisible();
  });

  test("uploads a valid CSV, previews it, and commits the batch", async ({ page }) => {
    test.setTimeout(120_000);

    const suffix = randomUUID().slice(0, 8).toUpperCase();
    const baseSku = `E2E-IMP-${suffix}`;
    const variantSku = `E2E-IMP-V-${suffix}`;
    let jobId: string | undefined;

    try {
      await signIn(page, "/admin/imports");

      await page.getByLabel("Product CSV", { exact: true }).setInputFiles({
        name: "e2e-valid.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(validCsv(baseSku, variantSku)),
      });

      await page.getByRole("button", { name: "Validate and preview", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/imports\/[^/?]+$/, {
        timeout: 30_000,
      });
      const createdJobId = new URL(page.url()).pathname.split("/").at(-1);
      if (!createdJobId) throw new Error("The import job ID was missing from the URL.");
      jobId = createdJobId;

      await expect(page.getByText("Ready to import", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("heading", { name: `E2E Import ${baseSku}`, exact: true }),
      ).toBeVisible();

      await page.getByRole("button", { name: "Import all 1 products", exact: true }).click();

      await expect(page).toHaveURL(/operation=committed/, { timeout: 60_000 });
      await expect(page.getByText("The complete batch was imported successfully.")).toBeVisible();

      const job = await prisma.productImportJob.findUniqueOrThrow({
        where: { id: createdJobId },
      });
      expect(job.status).toBe("COMPLETED");
      expect(job.importedProducts).toBe(1);

      expect(await prisma.product.count({ where: { baseSku } })).toBe(1);
    } finally {
      await cleanupJob(jobId);
    }
  });

  test("previews an invalid CSV without creating a product and supports cancellation", async ({
    page,
  }) => {
    test.setTimeout(90_000);

    const suffix = randomUUID().slice(0, 8).toUpperCase();
    const baseSku = `E2E-BAD-${suffix}`;
    let jobId: string | undefined;

    try {
      await signIn(page, "/admin/imports");

      const invalid = createCsv(PRODUCT_IMPORT_REQUIRED_HEADERS, [
        [`Bad ${baseSku}`, baseSku, "Default", `BAD-V-${suffix}`, "-1"],
      ]);

      await page.getByLabel("Product CSV", { exact: true }).setInputFiles({
        name: "e2e-invalid.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(invalid),
      });
      await page.getByRole("button", { name: "Validate and preview", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/imports\/[^/?]+$/, {
        timeout: 30_000,
      });
      const createdJobId = new URL(page.url()).pathname.split("/").at(-1);
      if (!createdJobId) throw new Error("The import job ID was missing from the URL.");
      jobId = createdJobId;

      await expect(page.getByText("Needs correction", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Download error report", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: /Import all/ })).toHaveCount(0);

      expect(await prisma.product.count({ where: { baseSku } })).toBe(0);

      await page.getByRole("button", { name: "Cancel import", exact: true }).click();
      await expect(page).toHaveURL(/operation=cancelled/, { timeout: 30_000 });

      const job = await prisma.productImportJob.findUniqueOrThrow({
        where: { id: createdJobId },
      });
      expect(job.status).toBe("CANCELLED");
    } finally {
      await cleanupJob(jobId);
    }
  });

  test("rejects a non-CSV upload in the UI without creating a job", async ({ page }) => {
    await signIn(page, "/admin/imports");

    const before = await prisma.productImportJob.count();

    await page.getByLabel("Product CSV", { exact: true }).setInputFiles({
      name: "products.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not,csv"),
    });

    await page.getByRole("button", { name: "Validate and preview", exact: true }).click();

    await expect(page.getByText(/Upload a UTF-8 CSV file/i)).toBeVisible();
    expect(await prisma.productImportJob.count()).toBe(before);
  });
});
