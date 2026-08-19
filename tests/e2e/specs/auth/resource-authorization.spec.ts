import { expect, test, type Page } from "@playwright/test";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL ?? "customer@crafty.demo";
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD ?? "CraftyDemo123!";

async function signInCustomer(page: Page, callbackUrl = "/account") {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(customerEmail);
  await page.getByLabel("Password").fill(customerPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`),
    { timeout: 30_000 },
  );
}

test.describe("resource authorization regression", () => {
  test("anonymous users cannot open customer-owned resource pages", async ({ page }) => {
    for (const route of ["/account/orders", "/account/reviews", "/account/requests", "/account/security/sessions"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/, { timeout: 15_000 });
    }
  });

  test("a customer can open only their own order listing", async ({ page }) => {
    await signInCustomer(page, "/account/orders");
    await expect(page.getByRole("heading", { name: "Your orders" })).toBeVisible();
  });

  test("a fabricated customer order id does not expose order data", async ({ page }) => {
    await signInCustomer(page);
    await page.goto("/account/orders/not-a-real-order-id");
    await expect(page.getByText("This page is not in the collection.")).toBeVisible();
    await expect(page.getByText(/delivery address/i)).toHaveCount(0);
  });

  test("resource APIs reject cross-origin mutations before authentication", async ({ request }) => {
    const response = await request.post("/api/wishlist", {
      data: { productId: "fake", selected: true },
      headers: { origin: "https://attacker.example" },
    });
    expect(response.status()).toBe(403);
  });
});
