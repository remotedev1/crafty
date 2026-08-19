import { expect, test, type Page } from "@playwright/test";

const superAdminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const superAdminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signInAdmin(page: Page) {
  await page.goto("/sign-in?callbackUrl=%2Fadmin");
  await page.getByLabel("Email address").fill(superAdminEmail);
  await page.getByLabel("Password").fill(superAdminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin(?:\?|$)/, { timeout: 20_000 });
}

const formRoutes = [
  "/admin/products/new",
  "/admin/categories/new",
  "/admin/collections/new",
  "/admin/materials/new",
  "/admin/colors/new",
  "/admin/tags/new",
  "/admin/labels/new",
  "/admin/sales/new",
  "/admin/settings/business",
  "/admin/settings/maintenance",
  "/admin/settings/notifications",
  "/admin/settings/commerce",
  "/admin/seo/settings",
  "/admin/seo/redirects",
] as const;

test.describe("admin forms responsive UX", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAdmin(page);
  });

  for (const route of formRoutes) {
    test(`${route} has no mobile overflow and uses touch-friendly controls`, async ({ page }) => {
      await page.goto(route);
      const content = page.locator("#admin-content");
      await expect(content).toBeVisible();

      const overflow = await page.evaluate(() =>
        Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      );
      expect(overflow, `horizontal overflow on ${route}`).toBeLessThanOrEqual(1);

      const form = content.locator("form").first();
      await expect(form).toBeVisible();

      const textControls = form.locator(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea',
      );
      const count = await textControls.count();
      expect(count, `expected form controls on ${route}`).toBeGreaterThan(0);

      for (let index = 0; index < Math.min(count, 8); index += 1) {
        const control = textControls.nth(index);
        if (!(await control.isVisible())) continue;
        const metrics = await control.evaluate((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return { height: rect.height, fontSize: Number.parseFloat(style.fontSize) };
        });
        expect(metrics.height, `control height on ${route}`).toBeGreaterThanOrEqual(44);
        expect(metrics.fontSize, `mobile control font-size on ${route}`).toBeGreaterThanOrEqual(16);
      }
    });
  }
});
