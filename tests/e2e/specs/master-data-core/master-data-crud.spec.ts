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

test.describe("catalogue master-data CRUD", () => {
  test("creates a brand, assigns it to the product editor, and publishes its public page", async ({
    page,
  }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-brand-${suffix}`;
    let id: string | undefined;
    let linkedProductId: string | undefined;

    try {
      await signIn(page, "/admin/brands/new");
      await page.getByLabel(/Name \*/).fill(`E2E Brand ${suffix}`);
      await page.getByLabel("Website", { exact: true }).fill("https://example.com/brand");
      await page.getByLabel("Status").selectOption("ACTIVE");
      await page.getByRole("button", { name: "Create brand", exact: true }).click();
      await expect(page).toHaveURL(/\/admin\/brands\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      const brand = await prisma.brand.findUniqueOrThrow({ where: { slug } });
      id = brand.id;
      expect(brand.websiteUrl).toBe("https://example.com/brand");

      const updatedName = `E2E Updated Brand ${suffix}`;
      await page.getByLabel(/Name \*/).fill(updatedName);
      await page.getByLabel("Website", { exact: true }).fill("https://example.com/updated-brand");
      await page.getByRole("button", { name: "Save brand", exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/admin/brands/${id}/edit\\?saved=1$`), {
        timeout: 30_000,
      });

      const updatedBrand = await prisma.brand.findUniqueOrThrow({ where: { id } });
      expect(updatedBrand.name).toBe(updatedName);
      expect(updatedBrand.websiteUrl).toBe("https://example.com/updated-brand");
      expect(updatedBrand.version).toBeGreaterThan(brand.version);

      const linkedProductName = `E2E Branded Product ${suffix}`;
      const linkedProductSlug = `e2e-branded-product-${suffix}`;
      const linkedProduct = await prisma.product.create({
        data: {
          name: linkedProductName,
          slug: linkedProductSlug,
          baseSku: `E2E-BRANDED-${suffix.toUpperCase()}`,
          shortDescription: "Product linked to the E2E brand.",
          status: "PUBLISHED",
          publishedAt: new Date(),
          brandId: id,
          variants: {
            create: {
              name: "Default",
              sku: `E2E-BRANDED-${suffix.toUpperCase()}-DEFAULT`,
              priceInPaise: 12_500,
              status: "ACTIVE",
              isDefault: true,
            },
          },
        },
      });
      linkedProductId = linkedProduct.id;

      await page.goto("/admin/products/new");
      await expect(page.getByLabel("Brand")).toContainText(updatedName);
      await page.getByLabel("Brand").selectOption(id);

      await page.goto(`/brands/${slug}`);
      await expect(
        page.getByRole("heading", { name: updatedName, exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Visit brand website" })).toHaveAttribute(
        "href",
        "https://example.com/updated-brand",
      );
      await expect(
        page.getByRole("link", { name: `View ${linkedProductName}`, exact: true }),
      ).toBeVisible();
      await page.goto(`/products/${linkedProductSlug}`);
      await expect(page.getByRole("link", { name: updatedName, exact: true })).toHaveAttribute(
        "href",
        `/brands/${slug}`,
      );
    } finally {
      if (linkedProductId) {
        await prisma.analyticsEvent.deleteMany({ where: { productId: linkedProductId } });
        await prisma.product.deleteMany({ where: { id: linkedProductId } });
      }
      if (id) {
        await prisma.auditLog.deleteMany({ where: { entity: "brand", entityId: id } });
        await prisma.brand.deleteMany({ where: { id } });
      }
    }
  });

  test("archives and restores an unlinked brand from the catalogue list", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const brand = await prisma.brand.create({
      data: {
        name: `E2E Brand Archive ${suffix}`,
        slug: `e2e-brand-archive-${suffix}`,
        status: "ACTIVE",
        sortOrder: 0,
      },
    });

    try {
      await signIn(page, `/admin/brands?q=${encodeURIComponent(brand.name)}`);

      const row = page.locator("article").filter({ hasText: brand.name });
      await row.getByText("Archive", { exact: true }).click();
      await row.getByRole("button", { name: "Confirm archive", exact: true }).click();

      await expect(page).toHaveURL(/operation=archived/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Record archived");
      const archived = await prisma.brand.findUniqueOrThrow({ where: { id: brand.id } });
      expect(archived.status).toBe("ARCHIVED");
      expect(archived.deletedAt).not.toBeNull();

      await page.goto(`/admin/brands?q=${encodeURIComponent(brand.name)}&archived=1`);
      const archivedRow = page.locator("article").filter({ hasText: brand.name });
      await archivedRow.getByRole("button", { name: "Restore", exact: true }).click();

      await expect(page).toHaveURL(/operation=restored/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Record restored");
      const restored = await prisma.brand.findUniqueOrThrow({ where: { id: brand.id } });
      expect(restored.status).toBe("ACTIVE");
      expect(restored.deletedAt).toBeNull();
    } finally {
      await prisma.auditLog.deleteMany({ where: { entity: "brand", entityId: brand.id } });
      await prisma.brand.deleteMany({ where: { id: brand.id } });
    }
  });

  test("creates and edits a material with composition guidance", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-material-${suffix}`;
    let id: string | undefined;

    try {
      await signIn(page, "/admin/materials/new");

      await page.getByLabel(/Name \*/).fill(`E2E Material ${suffix}`);
      await expect(page.getByLabel(/Slug \*/)).toHaveValue(slug);
      await page.getByLabel("Composition", { exact: true }).fill("55% linen / 45% cotton");
      await page.getByLabel("Care instructions", { exact: true }).fill("Cold wash only.");
      await page.getByRole("button", { name: "Create material", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/materials\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      let row = await prisma.material.findUniqueOrThrow({ where: { slug } });
      id = row.id;
      expect(row.composition).toBe("55% linen / 45% cotton");
      expect(row.careInstructions).toBe("Cold wash only.");

      await page.getByLabel("Composition", { exact: true }).fill("100% linen");
      await page.getByRole("button", { name: "Save material", exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`/admin/materials/${id}/edit\\?saved=1$`), {
        timeout: 30_000,
      });

      row = await prisma.material.findUniqueOrThrow({ where: { id } });
      expect(row.composition).toBe("100% linen");
      expect(row.version).toBeGreaterThan(1);
    } finally {
      if (id) {
        await prisma.productMaterial.deleteMany({ where: { materialId: id } });
        await prisma.productVariant.updateMany({
          where: { materialId: id },
          data: { materialId: null },
        });
        await prisma.auditLog.deleteMany({
          where: { entity: "material", entityId: id },
        });
        await prisma.material.deleteMany({ where: { id } });
      }
    }
  });

  test("creates and edits a colour swatch", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-colour-${suffix}`;
    let id: string | undefined;

    try {
      await signIn(page, "/admin/colors/new");

      await page.getByLabel(/Name \*/).fill(`E2E Colour ${suffix}`);
      await page.getByLabel("Primary hex *", { exact: true }).fill("#123456");
      await page.getByLabel("Secondary hex", { exact: true }).fill("#ABCDEF");
      await page.getByRole("button", { name: "Create colour", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/colors\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      let row = await prisma.color.findUniqueOrThrow({ where: { slug } });
      id = row.id;
      expect(row.hexCode).toBe("#123456");
      expect(row.secondaryHexCode).toBe("#ABCDEF");

      await page.getByLabel("Primary hex *", { exact: true }).fill("#654321");
      await page.getByRole("button", { name: "Save colour", exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`/admin/colors/${id}/edit\\?saved=1$`), {
        timeout: 30_000,
      });

      row = await prisma.color.findUniqueOrThrow({ where: { id } });
      expect(row.hexCode).toBe("#654321");
    } finally {
      if (id) {
        await prisma.productColor.deleteMany({ where: { colorId: id } });
        await prisma.productVariant.updateMany({
          where: { colorId: id },
          data: { colorId: null },
        });
        await prisma.auditLog.deleteMany({
          where: { entity: "color", entityId: id },
        });
        await prisma.color.deleteMany({ where: { id } });
      }
    }
  });

  test("creates and edits a tag display colour", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-tag-${suffix}`;
    let id: string | undefined;

    try {
      await signIn(page, "/admin/tags/new");

      await page.getByLabel(/Name \*/).fill(`E2E Tag ${suffix}`);
      await page.getByLabel("Display colour", { exact: true }).fill("#AA44CC");
      await page.getByRole("button", { name: "Create tag", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/tags\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      let row = await prisma.tag.findUniqueOrThrow({ where: { slug } });
      id = row.id;
      expect(row.displayColor).toBe("#AA44CC");

      await page.getByLabel("Display colour", { exact: true }).fill("#334455");
      await page.getByRole("button", { name: "Save tag", exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`/admin/tags/${id}/edit\\?saved=1$`), {
        timeout: 30_000,
      });

      row = await prisma.tag.findUniqueOrThrow({ where: { id } });
      expect(row.displayColor).toBe("#334455");
    } finally {
      if (id) {
        await prisma.productTag.deleteMany({ where: { tagId: id } });
        await prisma.auditLog.deleteMany({
          where: { entity: "tag", entityId: id },
        });
        await prisma.tag.deleteMany({ where: { id } });
      }
    }
  });
});
