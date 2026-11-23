import { expect, test, type Page } from "@playwright/test";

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

async function expectNoOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    ),
  ).toBe(true);
}

test.describe("Product Labels and Batch Imports responsive UI", () => {
  test("Product Labels list and editor fit a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/labels");

    await expect(page.getByRole("heading", { name: "Product labels", exact: true })).toBeVisible();
    await expectNoOverflow(page);

    await page.goto("/admin/labels/new");
    await expect(page.getByRole("heading", { name: "Badge presentation", exact: true })).toBeVisible();
    await expect(page.getByLabel("Badge text *", { exact: true })).toBeVisible();
    await expectNoOverflow(page);
  });

  test("Batch Imports list/uploader fits a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/imports");

    await expect(page.getByRole("heading", { name: "Product imports", exact: true })).toBeVisible();
    await expect(page.getByLabel("Product CSV", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Validate and preview", exact: true }),
    ).toBeVisible();
    await expectNoOverflow(page);
  });
});
