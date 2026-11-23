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
    .poll(() => {
      const url = new URL(page.url());
      return `${url.pathname}${url.search}`;
    }, { timeout: 20_000 })
    .toBe(callbackUrl);
}

async function cleanup(id?: string) {
  if (!id) return;
  await prisma.productLabelAssignment.deleteMany({ where: { labelId: id } });
  await prisma.auditLog.deleteMany({
    where: { entity: "label", entityId: id },
  });
  await prisma.productLabel.deleteMany({ where: { id } });
}

test.describe("Product Labels", () => {
  test("anonymous users are redirected from list and create routes", async ({ page }) => {
    for (const route of ["/admin/labels", "/admin/labels/new"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/, { timeout: 15_000 });
      expect(new URL(page.url()).searchParams.get("callbackUrl")).toBe(route);
    }
  });

  test("creates and edits a styled scheduled product label", async ({ page }) => {
    test.setTimeout(120_000);

    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const slug = `e2e-label-${suffix}`;
    let id: string | undefined;

    try {
      await signIn(page, "/admin/labels/new");

      await page.getByLabel(/Name \*/).fill(`E2E Label ${suffix}`);
      await expect(page.getByLabel(/Slug \*/)).toHaveValue(slug);
      await page.getByLabel("Badge text *", { exact: true }).fill("Limited");
      await page.getByLabel("Background *", { exact: true }).fill("#112233");
      await page.getByLabel("Text colour *", { exact: true }).fill("#FFFFFF");
      await page.getByLabel("Starts at", { exact: true }).fill("2026-10-01T09:00");
      await page.getByLabel("Ends at", { exact: true }).fill("2026-10-31T18:00");
      await page
        .getByLabel("Future automation rules (JSON)", { exact: true })
        .fill('{"inventoryBelow":5}');

      await page
        .getByRole("button", { name: "Create product label", exact: true })
        .click();

      await expect(page).toHaveURL(/\/admin\/labels\/[^/]+\/edit\?created=1$/, {
        timeout: 30_000,
      });

      let row = await prisma.productLabel.findUniqueOrThrow({
        where: { slug },
      });
      id = row.id;
      expect(row.badgeText).toBe("Limited");
      expect(row.backgroundColor).toBe("#112233");
      expect(row.textColor).toBe("#FFFFFF");
      expect(row.rules).toEqual({ inventoryBelow: 5 });

      await page.getByLabel("Badge text *", { exact: true }).fill("Last few");
      await page
        .getByRole("button", { name: "Save product label", exact: true })
        .click();

      await expect(page).toHaveURL(
        new RegExp(`/admin/labels/${id}/edit\\?saved=1$`),
        { timeout: 60_000 },
      );

      row = await prisma.productLabel.findUniqueOrThrow({
        where: { id },
      });
      expect(row.badgeText).toBe("Last few");
      expect(row.version).toBeGreaterThan(1);
    } finally {
      await cleanup(id);
    }
  });

  test("archives and restores a product label", async ({ page }) => {
    test.setTimeout(90_000);

    const suffix = randomUUID().slice(0, 8).toLowerCase();
    const label = await prisma.productLabel.create({
      data: {
        name: `E2E Label Workflow ${suffix}`,
        slug: `e2e-label-workflow-${suffix}`,
        status: "HIDDEN",
        priority: 50000,
        badgeText: "Hidden",
        backgroundColor: "#7F3653",
        textColor: "#FFFFFF",
      },
    });

    try {
      await signIn(page, `/admin/labels?q=${encodeURIComponent(label.name)}`);

      const card = page.locator("article").filter({ hasText: label.name }).first();
      await card.getByText("Archive", { exact: true }).click();
      await card.getByRole("button", { name: "Confirm archive", exact: true }).click();
      await expect(page).toHaveURL(/operation=archived/, { timeout: 30_000 });

      await page.goto(`/admin/labels?q=${encodeURIComponent(label.name)}&archived=1`);
      const archivedCard = page.locator("article").filter({ hasText: label.name }).first();
      await archivedCard.getByRole("button", { name: "Restore", exact: true }).click();
      await expect(page).toHaveURL(/operation=restored/, { timeout: 30_000 });

      const restored = await prisma.productLabel.findUniqueOrThrow({
        where: { id: label.id },
      });
      expect(restored.status).toBe("HIDDEN");
      expect(restored.deletedAt).toBeNull();
    } finally {
      await cleanup(label.id);
    }
  });
});
