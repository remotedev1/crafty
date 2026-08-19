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
  await expect(page).toHaveURL(new RegExp(callbackUrl.replaceAll("/", "\\/") + "(?:\\?|$)"));
}

test("admin archive/restore does not resurrect a previously removed variant", async ({ page }) => {
  const fx = await createBusinessFixture("E2E-RESTORE", 3);
  const removedAt = new Date(Date.now() - 60_000);
  const removed = await prisma.productVariant.create({
    data: {
      productId: fx.productId,
      name: "Removed Earlier",
      sku: `${fx.sku}-REMOVED`,
      priceInPaise: 13_500,
      costInPaise: 5_000,
      status: "ARCHIVED",
      statusBeforeArchive: "ACTIVE",
      isDefault: false,
      deletedAt: removedAt,
    },
  });

  await signIn(page, `/admin/products?query=${encodeURIComponent(fx.sku)}`);
  await page.getByRole("button", { name: "Archive", exact: true }).first().click();
  await expect.poll(async () => (await prisma.product.findUniqueOrThrow({ where: { id: fx.productId } })).status).toBe("ARCHIVED");

  await page.goto(`/admin/products?archived=1&query=${encodeURIComponent(fx.sku)}`);
  await page.getByRole("button", { name: "Restore", exact: true }).first().click();

  await expect.poll(async () => (await prisma.product.findUniqueOrThrow({ where: { id: fx.productId } })).deletedAt).toBeNull();
  const [restoredDefault, stillRemoved] = await Promise.all([
    prisma.productVariant.findUniqueOrThrow({ where: { id: fx.variantId } }),
    prisma.productVariant.findUniqueOrThrow({ where: { id: removed.id } }),
  ]);
  expect(restoredDefault.deletedAt).toBeNull();
  expect(restoredDefault.isDefault).toBe(true);
  expect(stillRemoved.deletedAt).not.toBeNull();
  expect(stillRemoved.status).toBe("ARCHIVED");
  expect(stillRemoved.isDefault).toBe(false);
});
