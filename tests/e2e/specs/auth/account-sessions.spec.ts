import { expect, test } from "@playwright/test";

test.describe("active sessions", () => {
  test("anonymous visitors cannot render active sessions", async ({ page }) => {
    await page.goto("/account/security/sessions");
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Faccount%2Fsecurity%2Fsessions/);
  });

  test("authenticated users see their current session without a raw token", async ({ page }) => {
    test.skip(
      !process.env.PLAYWRIGHT_USER_EMAIL || !process.env.PLAYWRIGHT_USER_PASSWORD,
      "Authenticated fixture credentials are not configured.",
    );

    await page.goto("/sign-in");
    await page.getByLabel(/email/i).fill(process.env.PLAYWRIGHT_USER_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.PLAYWRIGHT_USER_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(
      /\/account(?:\/security\/sessions)?(?:\?|$)/,
      { timeout: 30_000 },
    );
    await page.goto("/account/security/sessions");

    await expect(page.getByTestId("active-sessions-hero")).toBeVisible();
    await expect(page.getByTestId("current-session")).toBeVisible();
    await expect(page.getByText("Current session")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out other devices" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out everywhere" })).toBeVisible();

    const body = await page.locator("body").innerText();
    expect(body).not.toContain("session-token");
  });

  test("security page links to active sessions", async ({ page }) => {
    test.skip(
      !process.env.PLAYWRIGHT_USER_EMAIL || !process.env.PLAYWRIGHT_USER_PASSWORD,
      "Authenticated fixture credentials are not configured.",
    );

    await page.goto("/sign-in");
    await page.getByLabel(/email/i).fill(process.env.PLAYWRIGHT_USER_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.PLAYWRIGHT_USER_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(
      /\/account(?:\/security\/sessions)?(?:\?|$)/,
      { timeout: 30_000 },
    );
    await page.goto("/account/security");

    await expect(page.getByRole("link", { name: "Review sessions" })).toHaveAttribute(
      "href",
      "/account/security/sessions",
    );
  });
});
