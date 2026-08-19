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

test.describe("Crafty forgot password", () => {
  test("renders the private account recovery experience", async ({ page }) => {
    await page.goto("/forgot-password");

    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Return to sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
    await expect(page.getByText(/same confirmation whether or not the address is registered/i)).toBeVisible();
  });

  test("rejects malformed email before starting the reset request", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill("not-an-email");
    await page.getByRole("button", { name: "Send reset link" }).click();

    await expect(page.getByText("Enter a valid email address.", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/forgot-password(?:\?|$)/);
  });

  test("uses the anti-enumeration confirmation for an unregistered-looking address", async ({ page }) => {
    const unknownEmail = `unknown-reset-${Date.now()}@example.com`;

    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill(unknownEmail);
    await page.getByRole("button", { name: "Send reset link" }).click();

    await expect(page.getByRole("status")).toHaveText(
      "If that address is registered, a password reset link has been sent.",
      { timeout: 15_000 },
    );
    await expect(page.getByLabel("Email address")).toHaveValue("");
  });

  test("authenticated users are redirected away from public password recovery", async ({ page }) => {
    await signIn(page);
    await page.goto("/forgot-password");
    await expect(page).toHaveURL(/\/account(?:\?|$)/, { timeout: 15_000 });
  });
});
