import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect
    .poll(
      () => {
        const url = new URL(page.url());
        return `${url.pathname}${url.search}`;
      },
      { timeout: 20_000 },
    )
    .toBe(callbackUrl);
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(false);
}

test.describe("categories responsive admin UI", () => {
  test("category list is usable at a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/categories");

    await expect(
      page.getByRole("heading", { name: "Nested categories", exact: true }),
    ).toBeVisible();
    await expect(page.getByPlaceholder("Name, slug, path…")).toBeVisible();
    await expect(page.getByLabel("Include archived", { exact: true })).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("new category form is usable at a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/categories/new");

    await expect(
      page.getByRole("heading", { name: "Create category", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel(/Category name/)).toBeVisible();
    await expect(page.getByLabel("Parent category", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create category", exact: true }),
    ).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("category list and form render at desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, "/admin/categories");

    await expect(
      page.getByRole("heading", { name: "Nested categories", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Add category", exact: true }),
    ).toBeVisible();

    await page.goto("/admin/categories/new");
    await expect(
      page.getByRole("heading", { name: "Category details", exact: true }),
    ).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });
});
