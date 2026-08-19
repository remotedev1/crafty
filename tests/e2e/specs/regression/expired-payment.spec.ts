import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { prisma } from "@/lib/db";
import { createBusinessFixture, inventoryFor, prepareDummyCommerce } from "../../support/business-fixture";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL ?? "customer@crafty.demo";
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD ?? "CraftyDemo123!";
const dummySecret = process.env.PAYMENT_DUMMY_SECRET ?? "crafty-e2e-dummy-secret-32-chars";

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

function completionUrl(orderNumber: string, amount: number) {
  const returnUrl = `/checkout/phonepe/return?order=${encodeURIComponent(orderNumber)}`;
  const outcome = "COMPLETED";
  const value = `${orderNumber}\n${amount}\n${returnUrl}\n${outcome}`;
  const signature = createHmac("sha256", dummySecret).update(value).digest("hex");
  const query = new URLSearchParams({
    merchantReference: orderNumber,
    amount: String(amount),
    returnUrl,
    outcome,
    signature,
  });
  return `/api/payments/dummy/complete?${query}`;
}

test.describe.serial("remediation · expired payment", () => {
  let restoreCommerce: (() => Promise<void>) | undefined;
  test.beforeAll(async () => { restoreCommerce = await prepareDummyCommerce(); });
  test.afterAll(async () => { await restoreCommerce?.(); });

  test("payment completed after reservation expiry does not create a sale", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-EXPIRED", 4);
    await putInCart(page, fx.variantId, 2);
    await signIn(page, "/checkout");
    await page.getByLabel("Phone").fill("9876543210");
    await page.getByLabel("Address line 1").fill("42 Expiry Street");
    await page.getByLabel("City / locality").fill("Mysuru");
    await page.getByLabel("State").fill("Karnataka");
    await page.getByLabel("Postal code").fill("570001");

    await page.route("**/api/payments/dummy/complete**", (route) => route.abort());
    const startedAt = new Date();
    await page.getByRole("button", { name: "Pay securely" }).click();

    const customer = await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } });
    let orderId = "";
    await expect.poll(async () => {
      const order = await prisma.onlineOrder.findFirst({
        where: { userId: customer.id, createdAt: { gte: startedAt }, items: { some: { variantId: fx.variantId } } },
        orderBy: { createdAt: "desc" },
      });
      orderId = order?.id ?? "";
      return orderId;
    }).not.toBe("");

    await page.unroute("**/api/payments/dummy/complete**");
    const pending = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect((await inventoryFor(fx.variantId)).reserved).toBe(2);
    await prisma.onlineOrder.update({
      where: { id: orderId },
      data: { reservationExpiresAt: new Date(Date.now() - 5_000) },
    });

    await page.goto(completionUrl(pending.orderNumber, pending.totalInPaise));
    const closed = await prisma.onlineOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect(closed.status).toBe("EXPIRED");
    expect(closed.paymentStatus).toBe("COMPLETED");
    expect(closed.saleId).toBeNull();
    expect((await inventoryFor(fx.variantId)).reserved).toBe(0);
    expect((await inventoryFor(fx.variantId)).onHand).toBe(4);
    await expect(page.getByText("Expired", { exact: true })).toBeVisible();
  });
});
