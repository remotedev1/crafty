import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect
    .poll(() => {
      const url = new URL(page.url());
      return `${url.pathname}${url.search}`;
    }, { timeout: 20_000 })
    .toBe(callbackUrl);
}

async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    ),
  ).toBe(true);
}

test.describe("materials, colours and tags responsive UI", () => {
  const pages = [
    ["/admin/materials", "/admin/materials/new", "Materials", "Material guidance"],
    ["/admin/colors", "/admin/colors/new", "Colours", "Colour swatch"],
    ["/admin/tags", "/admin/tags/new", "Tags", "Admin display"],
  ] as const;

  for (const [listRoute, newRoute, title, specialistSection] of pages) {
    test(`${title} list and editor fit mobile viewport`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await signIn(page, listRoute);

      await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expect(page.getByPlaceholder("Name, slug, description…")).toBeVisible();
      await noOverflow(page);

      await page.goto(newRoute);
      await expect(
        page.getByRole("heading", { name: specialistSection, exact: true }),
      ).toBeVisible();
      await noOverflow(page);
    });
  }
});
