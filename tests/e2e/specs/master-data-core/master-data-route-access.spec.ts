import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect
    .poll(
      () => {
        const url = new URL(page.url());
        return `${url.pathname}${url.search}`;
      },
      { timeout: 20_000 },
    )
    .toBe(callbackUrl);
}

const modules = [
  { route: "/admin/materials", singular: "material", plural: "Materials" },
  { route: "/admin/brands", singular: "brand", plural: "Brands" },
  { route: "/admin/colors", singular: "colour", plural: "Colours" },
  { route: "/admin/tags", singular: "tag", plural: "Tags" },
] as const;

test.describe("catalogue master-data route access", () => {
  for (const catalogKind of modules) {
    test(`${catalogKind.route} rejects anonymous access`, async ({ page }) => {
      await page.goto(catalogKind.route);
      await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/, { timeout: 15_000 });
      expect(new URL(page.url()).searchParams.get("callbackUrl")).toBe(catalogKind.route);
    });

    test(`Super Admin can manage ${catalogKind.plural}`, async ({ page }) => {
      await signIn(page, catalogKind.route);
      await expect(
        page.getByRole("heading", { name: catalogKind.plural, exact: true }),
      ).toBeVisible();
      await expect(
        page
          .getByTestId("admin-page")
          .locator("header")
          .getByRole("link", { name: `Add ${catalogKind.singular}`, exact: true }),
      ).toBeVisible();

      await page.goto(`${catalogKind.route}/new`);
      await expect(
        page.getByRole("button", {
          name: `Create ${catalogKind.singular}`,
          exact: true,
        }),
      ).toBeVisible();
    });
  }
});
