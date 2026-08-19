import { expect, test, type Page } from "@playwright/test";

const superAdminEmail =
  process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const superAdminPassword =
  process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signInAdmin(page: Page) {
  await page.goto("/sign-in?callbackUrl=%2Fadmin");
  await page.getByLabel("Email address").fill(superAdminEmail);
  await page.getByLabel("Password").fill(superAdminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin(?:\?|$)/, { timeout: 20_000 });
}

test.describe("admin sidebar restored from working Crafty shell", () => {
  test("desktop sidebar is visible at lg breakpoint", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await signInAdmin(page);

    const sidebar = page.locator("#admin-sidebar");
    await expect(sidebar).toBeVisible();

    const box = await sidebar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.width).toBeGreaterThan(80);
  });

  test("mobile sidebar opens from the header menu", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAdmin(page);

    const sidebar = page.locator("#admin-sidebar");
    await expect(sidebar).not.toBeInViewport();

    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(sidebar).toBeInViewport();

    await sidebar.getByRole("button", { name: "Close navigation" }).click();
    await expect(sidebar).not.toBeInViewport();
  });

  test("collapse keeps desktop sidebar visible", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signInAdmin(page);

    const sidebar = page.locator("#admin-sidebar");
    const before = await sidebar.boundingBox();

    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(sidebar).toBeVisible();

    const after = await sidebar.boundingBox();
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(after!.width).toBeLessThan(before!.width);
    expect(after!.width).toBeGreaterThan(70);
  });
});
