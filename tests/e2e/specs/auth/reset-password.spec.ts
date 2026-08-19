import { expect, test } from "@playwright/test";

test.describe("Crafty reset password", () => {
  test("shows a safe recovery state when the reset token is missing", async ({ page }) => {
    await page.goto("/reset-password");

    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
    await expect(page.getByText(
      "This password reset link is invalid or has expired. Request a new link.",
      { exact: true },
    )).toBeVisible();
    await expect(page.getByRole("link", { name: "Request a new reset link" }).first()).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  test("does not render password fields when Better Auth redirects with an error", async ({ page }) => {
    await page.goto("/reset-password?token=example-token&error=INVALID_TOKEN");

    await expect(page.getByText("This password reset link is invalid or has expired. Request a new link.", {
      exact: true,
    })).toBeVisible();
    await expect(page.getByLabel("New password")).toHaveCount(0);
    await expect(page.getByLabel("Confirm new password")).toHaveCount(0);
  });

  test("renders the secure password form when a reset token is present", async ({ page }) => {
    await page.goto("/reset-password?token=example-reset-token");

    await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Confirm new password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Update password" })).toBeVisible();
    await expect(page.getByText(/all existing sessions are signed out after a successful reset/i)).toBeVisible();
  });

  test("rejects a short password before calling Better Auth", async ({ page }) => {
    let authRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/") && request.method() !== "GET") authRequests += 1;
    });

    await page.goto("/reset-password?token=example-reset-token");
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Confirm new password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Update password" }).click();

    await expect(page.getByText("Use between 12 and 128 characters.", { exact: true })).toBeVisible();
    expect(authRequests).toBe(0);
  });

  test("rejects mismatched passwords before calling Better Auth", async ({ page }) => {
    let authRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/auth/") && request.method() !== "GET") authRequests += 1;
    });

    await page.goto("/reset-password?token=example-reset-token");
    await page.getByLabel("New password", { exact: true }).fill("CraftySecure123!");
    await page.getByLabel("Confirm new password", { exact: true }).fill("CraftyDifferent123!");
    await page.getByRole("button", { name: "Update password" }).click();

    await expect(page.getByText("The passwords do not match.", { exact: true })).toBeVisible();
    expect(authRequests).toBe(0);
  });
});
