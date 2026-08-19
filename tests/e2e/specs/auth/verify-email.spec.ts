import { expect, test } from "@playwright/test";

test.describe("Crafty email verification", () => {
  test("renders a usable resend form even without an email query parameter", async ({ page }) => {
    await page.goto("/verify-email");

    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByRole("button", { name: "Resend verification email" })).toBeVisible();
  });

  test("normalizes and masks an email from the registration redirect", async ({ page }) => {
    await page.goto("/verify-email?email=Person%40Example.COM");

    await expect(page.getByText(/p\*\*\*@example\.com/i)).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue("person@example.com");
  });

  test("rejects malformed email before calling Better Auth", async ({ page }) => {
    let authRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/") && request.method() !== "GET") authRequests += 1;
    });

    await page.goto("/verify-email");
    await page.getByLabel("Email address").fill("not-an-email");
    await page.getByRole("button", { name: "Resend verification email" }).click();

    await expect(page.getByText("Enter a valid email address.", { exact: true })).toBeVisible();
    expect(authRequests).toBe(0);
  });

  test("does not expose an unknown account through resend", async ({ page }) => {
    await page.route("**/api/auth/**", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ code: "USER_NOT_FOUND", message: "User not found" }),
        });
        return;
      }
      await route.continue();
    });

    await page.goto("/verify-email");
    await page.getByLabel("Email address").fill("unknown@example.com");
    await page.getByRole("button", { name: "Resend verification email" }).click();

    await expect(page.getByRole("status")).toContainText(
      "If verification is still required for that address",
    );
    await expect(page.getByText(/user not found/i)).toHaveCount(0);
  });
});
