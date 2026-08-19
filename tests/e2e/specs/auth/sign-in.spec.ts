import { expect, test, type Page } from "@playwright/test";

const adminEmail =
  process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword =
  process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl = "/account") {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`), {
    timeout: 30_000,
  });
}

test.describe("Crafty sign-in", () => {
  test("renders the Crafty sign-in experience and recovery controls", async ({ page }) => {
    await page.goto("/sign-in");

    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByLabel("Remember me")).toBeChecked();
    await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/sign-up",
    );
  });

  test("rejects invalid credentials with a stable public error", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill("unknown-user@example.com");
    await page.getByLabel("Password").fill("DefinitelyWrong123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page.getByText("Unable to sign in with those credentials.", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in(?:\?|$)/);
  });

  test("preserves a protected callback after successful authentication", async ({ page }) => {
    await signIn(page, "/account/orders");
    await expect(page).toHaveURL(/\/account\/orders(?:\?|$)/);
  });

  test("authenticated users are redirected away from the sign-in page", async ({ page }) => {
    await signIn(page);
    await page.goto("/sign-in");
    await expect(page).toHaveURL(/\/account(?:\?|$)/, { timeout: 15_000 });
  });

  test("an external callback cannot become the post-login destination", async ({ page }) => {
    await page.goto("/sign-in?callbackUrl=https%3A%2F%2Fexample.org%2Fcapture");
    await page.getByLabel("Email address").fill(adminEmail);
    await page.getByLabel("Password").fill(adminPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/account(?:\?|$)/, { timeout: 30_000 });
    expect(new URL(page.url()).hostname).not.toBe("example.org");
  });

  test("anonymous account access returns to sign-in with the intended callback", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Faccount$/, { timeout: 15_000 });
  });
});
