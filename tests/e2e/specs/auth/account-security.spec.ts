import { expect, test, type Page } from "@playwright/test";

const userEmail = process.env.PLAYWRIGHT_USER_EMAIL;
const userPassword = process.env.PLAYWRIGHT_USER_PASSWORD;

const hasAuthenticatedFixture = Boolean(
  userEmail && userPassword,
);

async function signIn(
  page: Page,
  callbackUrl = "/account",
): Promise<void> {
  if (!userEmail || !userPassword) {
    throw new Error(
      "PLAYWRIGHT_USER_EMAIL and PLAYWRIGHT_USER_PASSWORD are required.",
    );
  }

  await page.goto(
    `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`,
  );

  await expect(
    page.getByLabel(/email address/i),
  ).toBeVisible();

  await page
    .getByLabel(/email address/i)
    .fill(userEmail);

  await page
    .getByLabel(/password/i)
    .fill(userPassword);

  await page
    .getByRole("button", {
      name: /^sign in$/i,
    })
    .click();

  // Critical:
  // wait until Better Auth has finished setting the session
  // and the application has redirected.
  await expect(page).toHaveURL(
    new RegExp(
      `${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`,
    ),
    {
      timeout: 30_000,
    },
  );
}

test.describe("account security", () => {
  test(
    "anonymous visitors cannot render account security",
    async ({ page, context }) => {
      await context.clearCookies();

      await page.goto("/account/security");

      await expect(page).toHaveURL(
        /\/sign-in\?callbackUrl=%2Faccount%2Fsecurity/,
        {
          timeout: 20_000,
        },
      );
    },
  );

  test(
    "account overview links to security settings for authenticated users",
    async ({ page }) => {
      test.skip(
        !hasAuthenticatedFixture,
        "Authenticated fixture credentials are not configured.",
      );

      await signIn(page, "/account");

      await expect(
        page.getByRole("link", {
          name: "Security settings",
        }),
      ).toHaveAttribute(
        "href",
        "/account/security",
      );
    },
  );

  test(
    "authenticated users can open security and retain session controls",
    async ({ page }) => {
      test.skip(
        !hasAuthenticatedFixture,
        "Authenticated fixture credentials are not configured.",
      );

      // Go directly to the route this test actually needs.
      await signIn(
        page,
        "/account/security",
      );

      await expect(
        page.getByTestId(
          "account-security-hero",
        ),
      ).toBeVisible();

      await expect(
        page.getByRole("heading", {
          name: /keep your crafty account protected/i,
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("button", {
          name: "Sign out other devices",
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("button", {
          name: "Sign out everywhere",
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("link", {
          name: "Reset password",
        }),
      ).toHaveAttribute(
        "href",
        "/forgot-password",
      );
    },
  );
});