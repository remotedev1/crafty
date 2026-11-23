import { randomUUID } from "node:crypto";

import { expect, test, type Locator, type Page } from "@playwright/test";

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

function collectionCard(page: Page, name: string): Locator {
  return page.locator("article").filter({ hasText: name }).first();
}

async function cleanupCollections(ids: string[]) {
  if (!ids.length) return;
  await prisma.productCollection.deleteMany({
    where: { collectionId: { in: ids } },
  });
  await prisma.auditLog.deleteMany({
    where: { entity: "collection", entityId: { in: ids } },
  });
  await prisma.collection.deleteMany({
    where: { id: { in: ids } },
  });
}

test.describe("collection list workflows", () => {
  test("search, status, and archived filters preserve their query state", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const activeName = `E2E-COL-FILTER-${suffix} Active`;
    const hiddenName = `E2E-COL-FILTER-${suffix} Hidden`;

    const active = await prisma.collection.create({
      data: {
        name: activeName,
        slug: `e2e-col-filter-active-${suffix}`,
        description: "searchable active collection",
        status: "ACTIVE",
        sortOrder: 0,
      },
    });
    const hidden = await prisma.collection.create({
      data: {
        name: hiddenName,
        slug: `e2e-col-filter-hidden-${suffix}`,
        description: "searchable hidden collection",
        status: "HIDDEN",
        sortOrder: 1,
      },
    });

    try {
      await signIn(page, "/admin/collections");

      const form = page.locator("form").filter({
        has: page.getByPlaceholder("Name, slug, description…"),
      });
      await form
        .getByPlaceholder("Name, slug, description…")
        .fill(`E2E-COL-FILTER-${suffix}`);
      await form.locator('select[name="status"]').selectOption("HIDDEN");
      await form.getByLabel("Include archived", { exact: true }).check();
      await form.getByRole("button", { name: "Apply", exact: true }).click();

      const url = new URL(page.url());
      expect(url.pathname).toBe("/admin/collections");
      expect(url.searchParams.get("q")).toBe(`E2E-COL-FILTER-${suffix}`);
      expect(url.searchParams.get("status")).toBe("HIDDEN");
      expect(url.searchParams.get("archived")).toBe("1");

      await expect(page.getByRole("heading", { name: hiddenName, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: activeName, exact: true })).toHaveCount(0);
    } finally {
      await cleanupCollections([active.id, hidden.id]);
    }
  });

  test("archives and restores a collection through the real server actions", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const collection = await prisma.collection.create({
      data: {
        name: `E2E-COL-ARCHIVE-${suffix}`,
        slug: `e2e-col-archive-${suffix}`,
        status: "HIDDEN",
        sortOrder: 0,
        isFeatured: true,
      },
    });

    try {
      await signIn(page, `/admin/collections?q=${encodeURIComponent(collection.name)}`);

      const card = collectionCard(page, collection.name);
      await card.getByText("Archive", { exact: true }).click();
      await card
        .getByRole("button", { name: "Confirm archive", exact: true })
        .click();

      await expect(page).toHaveURL(/operation=archived/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Record archived");

      const archived = await prisma.collection.findUniqueOrThrow({
        where: { id: collection.id },
      });
      expect(archived.status).toBe("ARCHIVED");
      expect(archived.statusBeforeArchive).toBe("HIDDEN");
      expect(archived.deletedAt).not.toBeNull();

      const filter = page.locator("form").filter({
        has: page.getByPlaceholder("Name, slug, description…"),
      });
      await filter.getByLabel("Include archived", { exact: true }).check();
      await filter
        .getByPlaceholder("Name, slug, description…")
        .fill(collection.name);
      await filter.getByRole("button", { name: "Apply", exact: true }).click();

      const archivedCard = collectionCard(page, collection.name);
      await archivedCard
        .getByRole("button", { name: "Restore", exact: true })
        .click();

      await expect(page).toHaveURL(/operation=restored/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Record restored");

      const restored = await prisma.collection.findUniqueOrThrow({
        where: { id: collection.id },
      });
      expect(restored.status).toBe("HIDDEN");
      expect(restored.statusBeforeArchive).toBeNull();
      expect(restored.deletedAt).toBeNull();
      expect(restored.isFeatured).toBe(true);
    } finally {
      await cleanupCollections([collection.id]);
    }
  });

  test("reorders two collection records and persists the swap", async ({ page }) => {
    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const first = await prisma.collection.create({
      data: {
        name: `E2E-COL-ORDER-${suffix} First`,
        slug: `e2e-col-order-first-${suffix}`,
        status: "ACTIVE",
        sortOrder: 50000,
      },
    });
    const second = await prisma.collection.create({
      data: {
        name: `E2E-COL-ORDER-${suffix} Second`,
        slug: `e2e-col-order-second-${suffix}`,
        status: "ACTIVE",
        sortOrder: 50001,
      },
    });

    try {
      await signIn(page, `/admin/collections?q=${encodeURIComponent(`E2E-COL-ORDER-${suffix}`)}`);

      const firstCard = collectionCard(page, first.name);
      await firstCard
        .getByRole("button", { name: `Move ${first.name} down`, exact: true })
        .click();

      await expect(page).toHaveURL(/operation=reordered/, { timeout: 30_000 });
      await expect(page.getByRole("status")).toContainText("Display order updated");

      const [updatedFirst, updatedSecond] = await Promise.all([
        prisma.collection.findUniqueOrThrow({ where: { id: first.id } }),
        prisma.collection.findUniqueOrThrow({ where: { id: second.id } }),
      ]);

      expect(updatedFirst.sortOrder).toBeGreaterThan(updatedSecond.sortOrder);
      expect(updatedFirst.version).toBeGreaterThan(first.version);
      expect(updatedSecond.version).toBeGreaterThan(second.version);
    } finally {
      await cleanupCollections([first.id, second.id]);
    }
  });
});
