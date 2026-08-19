import { expect, test, type Page } from "@playwright/test";

const adminEmail =
  process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword =
  process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signInAdmin(page: Page, callbackUrl = "/admin") {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin(?:\/[^?]*)?(?:\?|$)/, {
    timeout: 30_000,
  });
  await expect(page).toHaveURL(new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`), {
    timeout: 20_000,
  });
}

test.describe("admin authorization boundary", () => {
  test("anonymous admin requests return to sign in with the requested callback", async ({ page }) => {
    await page.goto("/admin/collections");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fadmin%2Fcollections$/, {
      timeout: 15_000,
    });
  });

  test("a seeded administrator can open a registered admin route", async ({ page }) => {
    await signInAdmin(page, "/admin/collections");
    await expect(page.getByTestId("admin-page")).toBeVisible();
  });

  test("a seeded administrator can open a registered manage route", async ({ page }) => {
    await signInAdmin(page, "/admin/collections/new");
    await expect(page.getByTestId("admin-page")).toBeVisible();
  });

  test("unknown admin paths fail closed instead of inheriting /admin access", async ({ page }) => {
    await signInAdmin(page);
    await page.goto("/admin/unregistered-security-test");
    await expect(page).toHaveURL(/\/forbidden(?:\?|$)/, { timeout: 15_000 });
  });
});
