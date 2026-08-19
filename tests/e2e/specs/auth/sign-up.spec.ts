import { expect, test, type Page } from "@playwright/test";

const adminEmail =
  process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword =
  process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/account(?:\?|$)/, { timeout: 30_000 });
}

test.describe("Crafty sign-up", () => {
  test("renders the Crafty registration experience", async ({ page }) => {
    await page.goto("/sign-up");

    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.getByLabel("Full name")).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Confirm password")).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });

  test("rejects invalid registration fields before submission", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill(" ");
    await page.getByLabel("Email address").fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("CraftySecure123!");
    await page.getByLabel("Confirm password").fill("CraftySecure123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Use between 2 and 100 characters for your name.", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/sign-up(?:\?|$)/);
  });

  test("rejects mismatched passwords without calling the registration flow", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Crafty Customer");
    await page.getByLabel("Email address").fill("customer@example.com");
    await page.getByLabel("Password", { exact: true }).fill("CraftySecure123!");
    await page.getByLabel("Confirm password").fill("CraftyDifferent123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("The passwords do not match.", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/sign-up(?:\?|$)/);
  });

  test("creates a new customer account and returns to sign-in when verification is disabled", async ({
    page,
  }) => {
    const uniqueEmail = `e2e-signup-${Date.now()}-${test.info().project.name}@example.com`;

    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("E2E Crafty Customer");
    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill("CraftySecure123!");
    await page.getByLabel("Confirm password").fill("CraftySecure123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/sign-in\?registered=1$/, { timeout: 20_000 });
    await expect(page.getByText("Your account was created. Sign in to continue.")).toBeVisible();
  });

  test("authenticated users cannot open the guest registration page", async ({ page }) => {
    await signIn(page);
    await page.goto("/sign-up");
    await expect(page).toHaveURL(/\/account(?:\?|$)/, { timeout: 15_000 });
  });
});
