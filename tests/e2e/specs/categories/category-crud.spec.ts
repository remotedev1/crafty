import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { prisma } from "@/lib/db";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  if (process.env.PLAYWRIGHT_STORAGE_STATE) {
    await page.goto(callbackUrl);
    await expect
      .poll(
        () => {
          const url = new URL(page.url());
          return `${url.pathname}${url.search}`;
        },
        { timeout: 20_000 },
      )
      .toBe(callbackUrl);
    return;
  }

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

async function cleanupCategoryBranch(pathPrefix: string) {
  await prisma.category.deleteMany({
    where: {
      OR: [{ path: pathPrefix }, { path: { startsWith: `${pathPrefix}/` } }],
    },
  });
}

test.describe("category create and edit", () => {
  test("creates a root category through the admin UI and persists it", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const name = `E2E Category ${suffix}`;
    const slug = `e2e-category-${suffix}`;
    const path = `/${slug}`;

    try {
      await signIn(page, "/admin/categories/new");

      await page.getByLabel(/Category name/).fill(name);
      await expect(page.getByLabel(/URL slug/)).toHaveValue(slug);
      await page.getByRole("combobox", { name: /^Status/ }).selectOption("ACTIVE");
      await page.getByRole("spinbutton", { name: /^Sort order/ }).fill("17");
      await page.getByRole("checkbox", { name: /^Featured category/ }).check();
      await page
        .getByLabel("Description", { exact: true })
        .fill("Fresh Playwright category certification fixture.");

      await page.getByRole("button", { name: "Create category", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/categories\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });
      await expect(page.getByRole("status")).toContainText("Category created");

      const created = await prisma.category.findUniqueOrThrow({ where: { path } });
      expect(created.name).toBe(name);
      expect(created.slug).toBe(slug);
      expect(created.parentId).toBeNull();
      expect(created.depth).toBe(0);
      expect(created.status).toBe("ACTIVE");
      expect(created.sortOrder).toBe(17);
      expect(created.isFeatured).toBe(true);
      expect(created.description).toBe("Fresh Playwright category certification fixture.");
    } finally {
      await cleanupCategoryBranch(path);
    }
  });

  test("shows a server conflict and does not create a duplicate category path", async ({
    page,
  }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-category-conflict-${suffix}`;
    const path = `/${slug}`;

    const existing = await prisma.category.create({
      data: {
        name: `Existing ${suffix}`,
        slug,
        path,
        status: "DRAFT",
        sortOrder: 0,
        depth: 0,
      },
    });

    try {
      await signIn(page, "/admin/categories/new");

      await page.getByLabel(/Category name/).fill(`Duplicate ${suffix}`);
      await page.getByLabel(/URL slug/).fill(slug);
      await page.getByRole("button", { name: "Create category", exact: true }).click();

      await expect(page.getByRole("alert").filter({ hasText: "Category not saved" })).toBeVisible({
        timeout: 20_000,
      });

      expect(await prisma.category.count({ where: { path } })).toBe(1);
      expect(
        await prisma.category.count({
          where: {
            path,
            NOT: { id: existing.id },
          },
        }),
      ).toBe(0);
    } finally {
      await cleanupCategoryBranch(path);
    }
  });

  test("edits a category and persists the new values", async ({ page }) => {
    test.setTimeout(60_000);
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const oldSlug = `e2e-edit-${suffix}`;
    const oldPath = `/${oldSlug}`;
    const newName = `E2E Edited Category ${suffix}`;
    const newSlug = `e2e-edited-category-${suffix}`;
    const newPath = `/${newSlug}`;

    const category = await prisma.category.create({
      data: {
        name: `E2E Edit ${suffix}`,
        slug: oldSlug,
        path: oldPath,
        description: "Before edit",
        status: "DRAFT",
        sortOrder: 2,
        depth: 0,
      },
    });

    try {
      await signIn(page, `/admin/categories/${category.id}/edit`);

      await page.getByLabel(/Category name/).fill(newName);
      await page.getByLabel(/URL slug/).fill(newSlug);
      await page.getByRole("combobox", { name: /^Status/ }).selectOption("HIDDEN");
      await page.getByRole("spinbutton", { name: /^Sort order/ }).fill("8");
      await page.getByRole("checkbox", { name: /^Featured category/ }).check();
      const descriptionField = page.getByRole("textbox", {
        name: "Description",
        exact: true,
      });
      await expect(descriptionField).toBeVisible({ timeout: 30_000 });
      await descriptionField.fill("After edit");

      await page.getByRole("button", { name: "Save category", exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`/admin/categories/${category.id}/edit\\?saved=1$`), {
        timeout: 30_000,
      });
      await expect(page.getByRole("status")).toContainText("Changes saved");

      const updated = await prisma.category.findUniqueOrThrow({
        where: { id: category.id },
      });

      expect(updated.name).toBe(newName);
      expect(updated.slug).toBe(newSlug);
      expect(updated.path).toBe(newPath);
      expect(updated.status).toBe("HIDDEN");
      expect(updated.sortOrder).toBe(8);
      expect(updated.isFeatured).toBe(true);
      expect(updated.description).toBe("After edit");
      expect(updated.version).toBeGreaterThan(category.version);
    } finally {
      await cleanupCategoryBranch(oldPath);
      await cleanupCategoryBranch(newPath);
    }
  });
});
