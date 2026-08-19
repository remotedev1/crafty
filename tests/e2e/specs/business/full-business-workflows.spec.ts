import { expect, test, type Page } from "@playwright/test";
import { prisma } from "@/lib/db";
import { createBusinessFixture, inventoryFor, prepareDummyCommerce } from "../../support/business-fixture";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";
const customerEmail = process.env.E2E_CUSTOMER_EMAIL ?? "customer@crafty.demo";
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, email: string, password: string, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(callbackUrl.replaceAll("/", "\\/") + "(?:\\?|$)"), { timeout: 20_000 });
}

async function putInCart(page: Page, variantId: string, quantity: number) {
  await page.goto("/");
  await page.evaluate(({ variantId, quantity }) => {
    localStorage.setItem("crafty-cart-v1", JSON.stringify([{ variantId, quantity }]));
    window.dispatchEvent(new Event("crafty-cart-change"));
  }, { variantId, quantity });
}

async function checkout(page: Page, variantId: string, quantity: number) {
  await putInCart(page, variantId, quantity);
  await signIn(page, customerEmail, customerPassword, "/checkout");
  await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
  await page.getByLabel("Phone").fill("9876543210");
  await page.getByLabel("Address line 1").fill("42 Test Street");
  await page.getByLabel("City / locality").fill("Bengaluru");
  await page.getByLabel("State").fill("Karnataka");
  await page.getByLabel("Postal code").fill("560001");
  await page.getByRole("button", { name: "Pay securely" }).click();
  await expect(page).toHaveURL(/\/checkout\/phonepe\/return\?order=/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeVisible();
  const orderLink = page.getByRole("link", { name: "View order" });
  const orderHref = await orderLink.getAttribute("href");
  expect(orderHref).toMatch(/^\/account\/orders\/[0-9a-f-]{36}$/);
  await orderLink.click();
  await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f-]{36}(?:\?|$)/, { timeout: 30_000 });
  return orderHref!.split("/account/orders/")[1]!;
}

async function completeSale(page: Page) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.getByRole("button", { name: "Complete directly" }).click();
    try {
      await page.waitForURL(/operation=completed/, { timeout: 15_000 });
      return;
    } catch {
      await page.reload();
    }
  }
  await expect(page).toHaveURL(/operation=completed/, { timeout: 30_000 });
}

test.describe.serial("Part 11 · full-system business workflows", () => {
  let restoreCommerce: (() => Promise<void>) | undefined;
  test.beforeAll(async () => { restoreCommerce = await prepareDummyCommerce(); });
  test.afterAll(async () => { await restoreCommerce?.(); });

  test("admin UI: stock in → create sale → complete sale persists exact stock effect", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-SALE", 0);
    await signIn(page, adminEmail, adminPassword, `/admin/inventory/${fx.variantId}`);
    await page.getByLabel("Movement type").selectOption("STOCK_IN");
    await page.getByLabel("Quantity").fill("8");
    await page.getByLabel("Reference", { exact: true }).fill(`E2E-${fx.sku}`);
    await page.getByRole("button", { name: "Record movement" }).click();
    await expect(page.getByText("Inventory movement recorded")).toBeVisible();
    expect((await inventoryFor(fx.variantId)).onHand).toBe(8);

    await page.goto("/admin/sales/new");
    await page.locator("section").filter({ hasText: "Sale items" }).locator("select").selectOption(fx.variantId);
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel("Quantity").last().fill("2");
    await page.getByRole("button", { name: "Create draft sale" }).click();
    await expect(page).toHaveURL(/\/admin\/sales\/[0-9a-f-]{36}(?:\?|$)/, {
      timeout: 30_000,
    });
    const saleId = page.url().split("/admin/sales/")[1]!.split(/[?#]/)[0]!;
    await page.reload();
    await completeSale(page);

    const [inventory, saleOut, sale] = await Promise.all([
      inventoryFor(fx.variantId),
      prisma.inventoryMovement.count({ where: { inventoryItem: { variantId: fx.variantId }, type: "SALE_OUT", reference: { contains: "SAL-" } } }),
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
    ]);
    expect(inventory.onHand).toBe(6);
    expect(inventory.reserved).toBe(0);
    expect(sale.status).toBe("COMPLETED");
    expect(saleOut).toBe(1);
  });

  test("customer UI: checkout → dummy payment → confirmed order deducts stock once", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-ORDER", 5);
    const orderId = await checkout(page, fx.variantId, 2);
    await expect(page.getByText(/COMPLETED|Confirmed|CONFIRMED/i).first()).toBeVisible();
    const [inventory, order, saleOut] = await Promise.all([
      inventoryFor(fx.variantId),
      prisma.onlineOrder.findUniqueOrThrow({ where: { id: orderId } }),
      prisma.inventoryMovement.count({ where: { inventoryItem: { variantId: fx.variantId }, type: "SALE_OUT" } }),
    ]);
    expect(order.status).toBe("CONFIRMED");
    expect(order.paymentStatus).toBe("COMPLETED");
    expect(inventory.onHand).toBe(3);
    expect(inventory.reserved).toBe(0);
    expect(saleOut).toBe(1);
  });

  test("admin UI: unpaid order cancellation releases the reservation", async ({ page, browser }) => {
    const fx = await createBusinessFixture("E2E-CANCEL", 4);
    const customerContext = await browser.newContext();
    const customer = await customerContext.newPage();
    await putInCart(customer, fx.variantId, 2);
    await signIn(customer, customerEmail, customerPassword, "/checkout");
    await customer.getByLabel("Phone").fill("9876543210");
    await customer.getByLabel("Address line 1").fill("42 Test Street");
    await customer.getByLabel("City / locality").fill("Mysuru");
    await customer.getByLabel("State").fill("Karnataka");
    await customer.getByLabel("Postal code").fill("570001");
    await customer.route("**/api/payments/dummy/complete**", (route) => route.abort());
    const responsePromise = customer.waitForResponse((r) => r.url().endsWith("/api/checkout") && r.request().method() === "POST");
    const checkoutStartedAt = new Date();
    await customer.getByRole("button", { name: "Pay securely" }).click();
    await responsePromise;
    const customerUser = await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } });
    let pendingOrderId = "";
    await expect.poll(async () => {
      const pendingOrder = await prisma.onlineOrder.findFirst({
        where: { userId: customerUser.id, createdAt: { gte: checkoutStartedAt } },
        orderBy: { createdAt: "desc" },
      });
      pendingOrderId = pendingOrder?.id ?? "";
      return pendingOrderId;
    }).not.toBe("");
    const payload = { orderId: pendingOrderId };
    await customerContext.close();

    expect((await inventoryFor(fx.variantId)).reserved).toBe(2);
    await signIn(page, adminEmail, adminPassword, `/admin/orders/${payload.orderId}`);
    await page.getByRole("checkbox", { name: /understand this changes payment/i }).check();
    await page.getByRole("button", { name: "Cancel unpaid order" }).click();
    await expect(page).toHaveURL(/operation=cancelled|\/admin\/orders\//);
    await expect.poll(async () => (await prisma.onlineOrder.findUniqueOrThrow({ where: { id: payload.orderId } })).status).toBe("CANCELLED");
    await expect.poll(async () => (await inventoryFor(fx.variantId)).reserved).toBe(0);
    const inventory = await inventoryFor(fx.variantId);
    expect(inventory.onHand).toBe(4);
    expect(inventory.reserved).toBe(0);
    expect(await prisma.inventoryReservationMovement.count({ where: { inventoryItem: { variantId: fx.variantId }, type: "RELEASE" } })).toBe(1);
  });

  test("admin UI: completed sale return restores stock and persists return history", async ({ page }) => {
    const fx = await createBusinessFixture("E2E-RETURN", 6);
    await signIn(page, adminEmail, adminPassword, "/admin/sales/new");
    await page.locator("section").filter({ hasText: "Sale items" }).locator("select").selectOption(fx.variantId);
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel("Quantity").last().fill("2");
    await page.getByRole("button", { name: "Create draft sale" }).click();
    await completeSale(page);
    await page.reload();
    await page.getByLabel("Restock").fill("1");
    await page.getByRole("button", { name: "Process return" }).click();
    await expect(page).toHaveURL(/operation=returned/);
    await expect(page.getByRole("heading", { name: "Return history" })).toBeVisible();
    const inventory = await inventoryFor(fx.variantId);
    expect(inventory.onHand).toBe(5);
    await expect.poll(() =>
      prisma.inventoryMovement.count({
        where: { inventoryItem: { variantId: fx.variantId }, type: "SALE_RETURN_IN" },
      }),
    ).toBe(1);
  });

  test("restricted customer cannot render admin UI and direct admin route remains server-blocked", async ({ page }) => {
    await signIn(page, customerEmail, customerPassword, "/account");
    await page.goto("/admin/products");
    await expect(page).not.toHaveURL(/\/admin\/products(?:\?|$)/);
    await expect(page.getByRole("heading", { name: /products/i })).toHaveCount(0);
  });
});
