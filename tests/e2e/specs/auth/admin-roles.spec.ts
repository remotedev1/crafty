import { expect, test, type Page } from "@playwright/test";

const superAdminEmail =
  process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const superAdminPassword =
  process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signInSuperAdmin(page: Page, callbackUrl = "/admin/roles") {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(superAdminEmail);
  await page.getByLabel("Password").fill(superAdminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`),
    { timeout: 20_000 },
  );
}

test.describe("roles and permissions administration", () => {
  test("anonymous visitors cannot render roles administration", async ({ page }) => {
    await page.goto("/admin/roles");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fadmin%2Froles$/, {
      timeout: 15_000,
    });
  });

  test("a Super Admin can review the role catalogue", async ({ page }) => {
    await signInSuperAdmin(page);

    await expect(page.getByRole("heading", { name: "Roles & permissions" })).toBeVisible();
    await expect(page.getByTestId("role-card").first()).toBeVisible();
    await expect(page.getByText("SUPER_ADMIN", { exact: true })).toBeVisible();
    await expect(page.getByText("Protected", { exact: true })).toBeVisible();
  });

  test("the protected Super Admin role has no save-permissions control", async ({ page }) => {
    await signInSuperAdmin(page);

    const superAdminCard = page
      .getByTestId("role-card")
      .filter({ hasText: "SUPER_ADMIN" });

    await expect(superAdminCard).toHaveCount(1);
    await expect(
      superAdminCard.getByRole("button", { name: "Save permissions" }),
    ).toHaveCount(0);
    await expect(
      superAdminCard.getByText(/protected role: permission changes are disabled/i),
    ).toBeVisible();
  });

  test("admin navigation exposes the roles page to a Super Admin", async ({ page }) => {
    await signInSuperAdmin(page, "/admin");

    await expect(
      page.getByRole("link", { name: "Roles & permissions" }),
    ).toHaveAttribute("href", "/admin/roles");
  });
});
