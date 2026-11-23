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

async function cleanupCollection(id?: string) {
  if (!id) return;
  await prisma.productCollection.deleteMany({ where: { collectionId: id } });
  await prisma.auditLog.deleteMany({
    where: { entity: "collection", entityId: id },
  });
  await prisma.collection.deleteMany({ where: { id } });
}

test.describe("collection create and edit", () => {
  test("creates a scheduled featured collection and persists its fields", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const name = `E2E Collection ${suffix}`;
    const slug = `e2e-collection-${suffix}`;
    let id: string | undefined;

    try {
      await signIn(page, "/admin/collections/new");

      await page.getByLabel(/Name \*/).fill(name);
      await expect(page.getByLabel(/Slug \*/)).toHaveValue(slug);
      await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("ACTIVE");
      await page.getByLabel("Display order", { exact: true }).fill("12");
      await page.getByLabel("Featured collection", { exact: true }).check();
      await page.getByLabel("Starts at", { exact: true }).fill("2026-10-01T09:30");
      await page.getByLabel("Ends at", { exact: true }).fill("2026-10-31T18:00");
      await page
        .getByLabel("Description", { exact: true })
        .fill("Fresh Collections Playwright certification fixture.");
      await page.getByLabel("SEO title", { exact: true }).fill("E2E collection SEO");
      await page
        .getByLabel("SEO description", { exact: true })
        .fill("Collection SEO description from Playwright.");

      await page
        .getByRole("button", { name: "Create collection", exact: true })
        .click();

      await expect(page).toHaveURL(/\/admin\/collections\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      const row = await prisma.collection.findUniqueOrThrow({ where: { slug } });
      id = row.id;

      expect(row.name).toBe(name);
      expect(row.status).toBe("ACTIVE");
      expect(row.sortOrder).toBe(12);
      expect(row.isFeatured).toBe(true);
      expect(row.description).toBe(
        "Fresh Collections Playwright certification fixture.",
      );
      expect(row.seoTitle).toBe("E2E collection SEO");
      expect(row.seoDescription).toBe(
        "Collection SEO description from Playwright.",
      );
      expect(row.startsAt).not.toBeNull();
      expect(row.endsAt).not.toBeNull();
      expect(row.endsAt!.getTime()).toBeGreaterThan(row.startsAt!.getTime());
    } finally {
      await cleanupCollection(id);
    }
  });

  test("rejects a duplicate collection slug without creating a second row", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-collection-duplicate-${suffix}`;

    const existing = await prisma.collection.create({
      data: {
        name: `Existing Collection ${suffix}`,
        slug,
        status: "DRAFT",
        sortOrder: 0,
      },
    });

    try {
      await signIn(page, "/admin/collections/new");

      await page.getByLabel(/Name \*/).fill(`Duplicate Collection ${suffix}`);
      await page.getByLabel(/Slug \*/).fill(slug);
      await page
        .getByRole("button", { name: "Create collection", exact: true })
        .click();

      await expect(
        page.getByRole("alert").filter({ hasText: "Record not saved" }),
      ).toBeVisible({ timeout: 20_000 });

      expect(await prisma.collection.count({ where: { slug } })).toBe(1);
    } finally {
      await cleanupCollection(existing.id);
    }
  });

  test("edits collection fields and increments the optimistic version", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-collection-edit-${suffix}`;

    const collection = await prisma.collection.create({
      data: {
        name: `E2E Collection Edit ${suffix}`,
        slug,
        description: "Before edit",
        status: "DRAFT",
        sortOrder: 2,
        isFeatured: false,
      },
    });

    try {
      await signIn(page, `/admin/collections/${collection.id}/edit`);

      await page.getByLabel(/Name \*/).fill(`E2E Updated Collection ${suffix}`);
      await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("HIDDEN");
      await page.getByLabel("Display order", { exact: true }).fill("22");
      await page.getByLabel("Featured collection", { exact: true }).check();
      await page.getByRole("textbox", { name: "Description", exact: true }).fill("After edit");
      await page.getByRole("textbox", { name: "SEO title", exact: true }).fill("Updated SEO title");

      await page
        .getByRole("button", { name: "Save collection", exact: true })
        .click();

      await expect(page).toHaveURL(
        new RegExp(`/admin/collections/${collection.id}/edit\\?saved=1$`),
        { timeout: 30_000 },
      );

      const updated = await prisma.collection.findUniqueOrThrow({
        where: { id: collection.id },
      });

      expect(updated.name).toBe(`E2E Updated Collection ${suffix}`);
      expect(updated.status).toBe("HIDDEN");
      expect(updated.sortOrder).toBe(22);
      expect(updated.isFeatured).toBe(true);
      expect(updated.description).toBe("After edit");
      expect(updated.seoTitle).toBe("Updated SEO title");
      expect(updated.version).toBe(collection.version + 1);
    } finally {
      await cleanupCollection(collection.id);
    }
  });
});
