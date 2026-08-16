import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_ADMIN_EMAIL ?? "admin@crafty.demo";
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl = "/account") {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`), {
    timeout: 20_000,
  });
}

test.describe("Crafty account overview", () => {
  test("anonymous visitors cannot render account content", async ({ page }) => {
    await page.goto("/account");

    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Faccount$/, { timeout: 15_000 });
    await expect(page.getByTestId("account-hero")).toHaveCount(0);
  });

  test("renders the authenticated account hub without dropping existing destinations", async ({
    page,
  }) => {
    await signIn(page);

    await expect(page.getByTestId("account-hero")).toBeVisible();
    await expect(page.getByRole("heading", { name: /welcome back,/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /view orders/i })).toHaveAttribute(
      "href",
      "/account/orders",
    );
    await expect(page.getByRole("link", { name: /open wishlist/i })).toHaveAttribute(
      "href",
      "/wishlist",
    );
    await expect(page.getByRole("link", { name: /view requests/i })).toHaveAttribute(
      "href",
      "/account/requests",
    );
    await expect(page.getByRole("link", { name: /view reviews/i })).toHaveAttribute(
      "href",
      "/account/reviews",
    );
  });

  test("keeps session-management actions available on the overview", async ({ page }) => {
    await signIn(page);

    await expect(page.getByRole("button", { name: "Sign out other devices" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out everywhere" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  });

  test("retains admin access for a seeded administrator", async ({ page }) => {
    await signIn(page);

    await expect(page.getByRole("link", { name: "Admin dashboard" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  test("does not print raw internal role names in the customer profile", async ({ page }) => {
    await signIn(page);

    await expect(page.getByText("SUPER_ADMIN", { exact: true })).toHaveCount(0);
  });
});
