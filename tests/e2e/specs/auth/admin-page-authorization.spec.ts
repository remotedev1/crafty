import { expect, test, type Page } from "@playwright/test";

const superAdminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const superAdminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(superAdminEmail);
  await page.getByLabel("Password").fill(superAdminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`), {
    timeout: 20_000,
  });
}

test.describe("remaining admin page authorization", () => {
  for (const route of [
    "/admin/collections",
    "/admin/colors",
    "/admin/labels",
    "/admin/materials",
    "/admin/tags",
  ]) {
    test(`${route} rejects anonymous access`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(
        new RegExp(
          `/sign-in\\?callbackUrl=${encodeURIComponent(route).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        ),
        { timeout: 15_000 },
      );
    });
  }

  test("Super Admin can open representative read and manage pages", async ({ page }) => {
    await signIn(page, "/admin/collections");
    await expect(page.getByTestId("admin-page")).toBeVisible();

    await page.goto("/admin/collections/new");
    await expect(page.getByTestId("admin-page")).toBeVisible();

    await page.goto("/admin/tags");
    await expect(page.getByTestId("admin-page")).toBeVisible();

    await page.goto("/admin/tags/new");
    await expect(page.getByTestId("admin-page")).toBeVisible();
  });
});
