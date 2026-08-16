import { expect, test } from "@playwright/test";

test.describe("account security", () => {
  test("anonymous visitors cannot render account security", async ({ page }) => {
    await page.goto("/account/security");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Faccount%2Fsecurity/);
  });

  test("account overview links to security settings for authenticated users", async ({ page }) => {
    test.skip(
      !process.env.PLAYWRIGHT_USER_EMAIL || !process.env.PLAYWRIGHT_USER_PASSWORD,
      "Authenticated fixture credentials are not configured.",
    );

    await page.goto("/sign-in");
    await page.getByLabel(/email/i).fill(process.env.PLAYWRIGHT_USER_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.PLAYWRIGHT_USER_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await page.goto("/account");

    await expect(page.getByRole("link", { name: "Security settings" })).toHaveAttribute(
      "href",
      "/account/security",
    );
  });

  test("authenticated users can open security and retain session controls", async ({ page }) => {
    test.skip(
      !process.env.PLAYWRIGHT_USER_EMAIL || !process.env.PLAYWRIGHT_USER_PASSWORD,
      "Authenticated fixture credentials are not configured.",
    );

    await page.goto("/sign-in");
    await page.getByLabel(/email/i).fill(process.env.PLAYWRIGHT_USER_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.PLAYWRIGHT_USER_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await page.goto("/account/security");

    await expect(page.getByTestId("account-security-hero")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /keep your crafty account protected/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out other devices" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out everywhere" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Reset password" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });
});
