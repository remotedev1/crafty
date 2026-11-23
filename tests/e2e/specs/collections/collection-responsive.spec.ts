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

test.describe("collections responsive admin UI", () => {
  test("collection list is usable on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/collections");

    await expect(page.getByRole("heading", { name: "Collections", exact: true })).toBeVisible();
    await expect(page.getByPlaceholder("Name, slug, description…")).toBeVisible();
    await expect(page.getByLabel("Include archived", { exact: true })).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("new collection form is usable on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "/admin/collections/new");

    await expect(
      page.getByRole("heading", { name: "New collection", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel(/Name \*/)).toBeVisible();
    await expect(page.getByLabel("Featured collection", { exact: true })).toBeVisible();
    await expect(page.getByLabel("SEO title", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create collection", exact: true }),
    ).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });

  test("collections render correctly at desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, "/admin/collections");

    await expect(
      page.getByRole("link", { name: "Add collection", exact: true }),
    ).toBeVisible();

    await page.goto("/admin/collections/new");
    await expect(
      page.getByRole("heading", { name: "Collection details", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Publishing and schedule", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "ImageKit media", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Search appearance", exact: true }),
    ).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });
});
