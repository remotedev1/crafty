import { expect, test, type Page } from "@playwright/test";
import { prisma } from "@/lib/db";
import { createBusinessFixture, prepareDummyCommerce } from "../../support/business-fixture";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL ?? "customer@crafty.demo";
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(customerEmail);
  await page.getByLabel("Password").fill(customerPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(callbackUrl.replaceAll("/", "\\/") + "(?:\\?|$)"));
}

async function putInCart(page: Page, variantId: string, quantity: number) {
  await page.goto("/");
  await page.evaluate(({ variantId, quantity }) => {
    localStorage.setItem("crafty-cart-v1", JSON.stringify([{ variantId, quantity }]));
    window.dispatchEvent(new Event("crafty-cart-change"));
  }, { variantId, quantity });
}

test.describe.serial("remediation · checkout freshness", () => {
  let restoreCommerce: (() => Promise<void>) | undefined;
  test.beforeAll(async () => { restoreCommerce = await prepareDummyCommerce(); });
  test.afterAll(async () => { await restoreCommerce?.(); });

  test("checkout charges the latest authoritative variant price", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-FRESH", 5);
    await putInCart(page, fx.variantId, 2);

    await prisma.productVariant.update({
      where: { id: fx.variantId },
      data: { priceInPaise: 15_500, version: { increment: 1 } },
    });

    await signIn(page, "/checkout");
    await page.getByLabel("Phone").fill("9876543210");
    await page.getByLabel("Address line 1").fill("42 Fresh Price Street");
    await page.getByLabel("City / locality").fill("Bengaluru");
    await page.getByLabel("State").fill("Karnataka");
    await page.getByLabel("Postal code").fill("560001");
    await page.getByRole("button", { name: "Pay securely" }).click();

    await expect(page).toHaveURL(/\/checkout\/phonepe\/return\?order=/, { timeout: 30_000 });
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } });
    const order = await prisma.onlineOrder.findFirstOrThrow({
      where: { userId: customer.id, items: { some: { variantId: fx.variantId } } },
      orderBy: { createdAt: "desc" },
      include: { items: true },
    });
    const line = order.items.find((item) => item.variantId === fx.variantId);
    expect(line?.unitPriceInPaise).toBe(15_500);
    expect(line?.lineTotalInPaise).toBe(31_000);
  });
});
