import { expect, test, type Page } from "@playwright/test";

const superAdminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const superAdminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signInSuperAdmin(page: Page, callbackUrl = "/admin/users") {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(superAdminEmail);
  await page.getByLabel("Password").fill(superAdminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`), {
    timeout: 20_000,
  });
}

test.describe("admin users", () => {
  test("anonymous visitors cannot render user administration", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fadmin%2Fusers$/, {
      timeout: 15_000,
    });
  });

  test("a Super Admin sees user governance safeguards and management controls", async ({
    page,
  }) => {
    await signInSuperAdmin(page);

    await expect(page.getByRole("heading", { name: "Users and staff" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Access safeguards" })).toBeVisible();
    await expect(page.getByText(/last active Super Admin/i)).toBeVisible();

    const rows = page.getByTestId("admin-user-row");
    await expect(rows.first()).toBeVisible();

    const selfRow = rows.filter({ hasText: superAdminEmail });
    await expect(selfRow).toHaveCount(1);
    await expect(selfRow.getByText("You", { exact: true })).toBeVisible();
    await expect(selfRow.getByLabel(new RegExp(`Status for`, "i"))).toBeDisabled();
  });

  test("does not expose temporary-password user creation before that lifecycle exists", async ({
    page,
  }) => {
    await signInSuperAdmin(page);

    await expect(page.getByRole("button", { name: /create user/i })).toHaveCount(0);
    await expect(page.getByLabel(/temporary password/i)).toHaveCount(0);
  });
});
