import { randomUUID } from "node:crypto";

import { expect, test, type Locator, type Page } from "@playwright/test";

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

async function cleanupByPrefix(prefix: string) {
  await prisma.category.deleteMany({
    where: { name: { startsWith: prefix } },
  });
}

function categoryCard(page: Page, name: string): Locator {
  const heading = page.getByRole("heading", { name, exact: true });
  return heading.locator(
    "xpath=ancestor::div[contains(concat(' ', normalize-space(@class), ' '), ' grid ')][1]",
  );
}

test.describe("category hierarchy workflows", () => {
  test("search and status filters preserve the matching branch context", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const prefix = `E2E-CAT-FILTER-${suffix}`;
    const parentName = `${prefix} Parent`;
    const childName = `${prefix} Hidden Child`;
    const parentSlug = `e2e-cat-filter-${suffix}`;
    const childSlug = `hidden-child`;

    const parent = await prisma.category.create({
      data: {
        name: parentName,
        slug: parentSlug,
        path: `/${parentSlug}`,
        status: "ACTIVE",
        sortOrder: 0,
        depth: 0,
      },
    });
    await prisma.category.create({
      data: {
        name: childName,
        slug: childSlug,
        path: `/${parentSlug}/${childSlug}`,
        status: "HIDDEN",
        sortOrder: 0,
        depth: 1,
        parentId: parent.id,
      },
    });

    try {
      await signIn(page, "/admin/categories");

      const form = page.locator("form").filter({
        has: page.getByPlaceholder("Name, slug, path…"),
      });

      await form.getByPlaceholder("Name, slug, path…").fill("Hidden Child");
      await form.getByRole("button", { name: "Apply", exact: true }).click();

      await expect(page.getByRole("heading", { name: childName, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: parentName, exact: true })).toBeVisible();

      const filteredForm = page.locator("form").filter({
        has: page.getByPlaceholder("Name, slug, path…"),
      });
      await filteredForm.locator('select[name="status"]').selectOption("HIDDEN");
      await filteredForm.getByRole("button", { name: "Apply", exact: true }).click();

      const url = new URL(page.url());
      expect(url.pathname).toBe("/admin/categories");
      expect(url.searchParams.get("q")).toBe("Hidden Child");
      expect(url.searchParams.get("status")).toBe("HIDDEN");
      await expect(page.getByRole("heading", { name: childName, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: parentName, exact: true })).toBeVisible();
    } finally {
      await cleanupByPrefix(prefix);
    }
  });

  test("creates a child then moves it to another parent and rewrites its path", async ({
    page,
  }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const prefix = `E2E-CAT-MOVE-${suffix}`;
    const parentASlug = `e2e-cat-move-a-${suffix}`;
    const parentBSlug = `e2e-cat-move-b-${suffix}`;

    const parentA = await prisma.category.create({
      data: {
        name: `${prefix} Parent A`,
        slug: parentASlug,
        path: `/${parentASlug}`,
        status: "ACTIVE",
        sortOrder: 0,
        depth: 0,
      },
    });
    const parentB = await prisma.category.create({
      data: {
        name: `${prefix} Parent B`,
        slug: parentBSlug,
        path: `/${parentBSlug}`,
        status: "ACTIVE",
        sortOrder: 1,
        depth: 0,
      },
    });

    let childId: string | null = null;

    try {
      await signIn(page, "/admin/categories/new");

      const childName = `${prefix} Child`;
      await page.getByLabel(/Category name/).fill(childName);
      const childSlug = await page.getByLabel(/URL slug/).inputValue();
      await page.locator('select[name="parentId"]').selectOption(parentA.id);
      await page.getByRole("button", { name: "Create category", exact: true }).click();

      await expect(page).toHaveURL(/\/admin\/categories\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      const child = await prisma.category.findFirstOrThrow({
        where: { name: childName },
      });
      childId = child.id;

      expect(child.parentId).toBe(parentA.id);
      expect(child.depth).toBe(1);
      expect(child.path).toBe(`/${parentASlug}/${childSlug}`);

      await page.locator('select[name="parentId"]').selectOption(parentB.id);
      await page.getByRole("button", { name: "Save category", exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`/admin/categories/${child.id}/edit\\?saved=1$`), {
        timeout: 30_000,
      });

      const moved = await prisma.category.findUniqueOrThrow({ where: { id: child.id } });
      expect(moved.parentId).toBe(parentB.id);
      expect(moved.depth).toBe(1);
      expect(moved.path).toBe(`/${parentBSlug}/${childSlug}`);
    } finally {
      if (childId) {
        await prisma.category.deleteMany({ where: { id: childId } });
      }
      await prisma.category.deleteMany({
        where: { id: { in: [parentA.id, parentB.id] } },
      });
    }
  });

  test("archives and restores a complete category branch through the list UI", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const prefix = `E2E-CAT-ARCHIVE-${suffix}`;
    const parentSlug = `e2e-cat-archive-${suffix}`;

    const parent = await prisma.category.create({
      data: {
        name: `${prefix} Parent`,
        slug: parentSlug,
        path: `/${parentSlug}`,
        status: "ACTIVE",
        sortOrder: 0,
        depth: 0,
      },
    });
    const child = await prisma.category.create({
      data: {
        name: `${prefix} Child`,
        slug: "child",
        path: `/${parentSlug}/child`,
        status: "HIDDEN",
        sortOrder: 0,
        depth: 1,
        parentId: parent.id,
      },
    });

    try {
      await signIn(page, "/admin/categories");

      const card = categoryCard(page, parent.name);
      await card.getByText("Archive", { exact: true }).click();
      await card.getByRole("button", { name: "Confirm archive", exact: true }).click();

      await expect(page).toHaveURL(/operation=archived/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Category branch archived");

      const archived = await prisma.category.findMany({
        where: { id: { in: [parent.id, child.id] } },
        orderBy: { depth: "asc" },
      });
      expect(archived).toHaveLength(2);
      expect(archived.every((item) => item.status === "ARCHIVED")).toBe(true);
      expect(archived.every((item) => item.deletedAt !== null)).toBe(true);
      expect(archived[0]?.archiveBatchId).toBe(parent.id);
      expect(archived[1]?.archiveBatchId).toBe(parent.id);

      const filterForm = page.locator("form").filter({
        has: page.getByPlaceholder("Name, slug, path…"),
      });
      await filterForm.getByLabel("Include archived", { exact: true }).check();
      await filterForm.getByPlaceholder("Name, slug, path…").fill(parent.name);
      await filterForm.getByRole("button", { name: "Apply", exact: true }).click();

      await expect(page.getByRole("heading", { name: parent.name, exact: true })).toBeVisible();

      const archivedCard = categoryCard(page, parent.name);
      await archivedCard.getByRole("button", { name: "Restore branch", exact: true }).click();

      await expect(page).toHaveURL(/operation=restored/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Category branch restored");

      const restoredParent = await prisma.category.findUniqueOrThrow({
        where: { id: parent.id },
      });
      const restoredChild = await prisma.category.findUniqueOrThrow({
        where: { id: child.id },
      });

      expect(restoredParent.status).toBe("ACTIVE");
      expect(restoredParent.deletedAt).toBeNull();
      expect(restoredChild.status).toBe("HIDDEN");
      expect(restoredChild.deletedAt).toBeNull();
    } finally {
      await prisma.category.deleteMany({ where: { id: child.id } });
      await prisma.category.deleteMany({ where: { id: parent.id } });
    }
  });

  test("reorders sibling categories through the list controls", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const prefix = `E2E-CAT-ORDER-${suffix}`;
    const parentSlug = `e2e-cat-order-parent-${suffix}`;

    const parent = await prisma.category.create({
      data: {
        name: `${prefix} Parent`,
        slug: parentSlug,
        path: `/${parentSlug}`,
        status: "ACTIVE",
        sortOrder: 0,
        depth: 0,
      },
    });

    const first = await prisma.category.create({
      data: {
        name: `${prefix} First`,
        slug: "first",
        path: `/${parentSlug}/first`,
        status: "ACTIVE",
        sortOrder: 0,
        depth: 1,
        parentId: parent.id,
      },
    });
    const second = await prisma.category.create({
      data: {
        name: `${prefix} Second`,
        slug: "second",
        path: `/${parentSlug}/second`,
        status: "ACTIVE",
        sortOrder: 1,
        depth: 1,
        parentId: parent.id,
      },
    });

    try {
      await signIn(page, `/admin/categories?q=${encodeURIComponent(prefix)}`);

      const firstCard = categoryCard(page, first.name);
      const moveDown = firstCard.getByRole("button", {
        name: `Move ${first.name} down`,
        exact: true,
      });
      await expect(moveDown).toBeVisible();
      await moveDown.click();

      await expect(page).toHaveURL(/operation=reordered/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Category order updated");

      const [updatedFirst, updatedSecond] = await Promise.all([
        prisma.category.findUniqueOrThrow({ where: { id: first.id } }),
        prisma.category.findUniqueOrThrow({ where: { id: second.id } }),
      ]);

      expect(updatedFirst.sortOrder).toBe(1);
      expect(updatedSecond.sortOrder).toBe(0);
      expect(updatedFirst.version).toBeGreaterThan(first.version);
      expect(updatedSecond.version).toBeGreaterThan(second.version);
    } finally {
      await prisma.category.deleteMany({
        where: { id: { in: [first.id, second.id] } },
      });
      await prisma.category.deleteMany({ where: { id: parent.id } });
    }
  });
});
