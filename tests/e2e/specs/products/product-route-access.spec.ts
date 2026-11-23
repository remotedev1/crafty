import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`),
    { timeout: 20_000 },
  );
}

test.describe("products admin route access", () => {
  for (const route of ["/admin/products", "/admin/products/new"]) {
    test(`${route} rejects anonymous access`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/, { timeout: 15_000 });
      expect(new URL(page.url()).searchParams.get("callbackUrl")).toBe(route);
    });
  }

  test("Super Admin can open product read and manage pages", async ({ page }) => {
    await signIn(page, "/admin/products");
    await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add product", exact: true })).toBeVisible();

    await page.goto("/admin/products/new");
    await expect(page.getByRole("heading", { name: "Create product", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create product", exact: true })).toBeVisible();
  });
});
