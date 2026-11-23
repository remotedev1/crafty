import { expect, test, type Page } from "@playwright/test";

import { prisma } from "@/lib/db";
import { createBusinessFixture } from "../../support/business-fixture";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL ?? "customer@crafty.demo";
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD ?? "CraftyDemo123!";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(customerEmail);
  await page.getByLabel("Password").fill(customerPassword);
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

async function deleteBusinessProduct(productId: string) {
  const variants = await prisma.productVariant.findMany({
    where: { productId },
    select: { id: true },
  });
  const variantIds = variants.map((variant) => variant.id);
  const inventoryItems = await prisma.inventoryItem.findMany({
    where: { variantId: { in: variantIds } },
    select: { id: true },
  });
  const inventoryItemIds = inventoryItems.map((item) => item.id);

  await prisma.analyticsEvent.deleteMany({ where: { productId } });
  await prisma.wishlistItem.deleteMany({ where: { productId } });
  await prisma.inventoryMovement.deleteMany({
    where: { inventoryItemId: { in: inventoryItemIds } },
  });
  await prisma.inventoryReservationMovement.deleteMany({
    where: { inventoryItemId: { in: inventoryItemIds } },
  });
  await prisma.inventoryItem.deleteMany({ where: { id: { in: inventoryItemIds } } });
  await prisma.product.deleteMany({ where: { id: productId } });
}

test.describe("public shop and wishlist workflows", () => {
  test("searches and filters the shop, then opens the product detail", async ({ page }) => {
    const fixture = await createBusinessFixture("E2E-SHOP", 2);

    try {
      await page.goto("/shop");
      const filters = page.locator("form").filter({
        has: page.getByLabel("Minimum price ₹"),
      });
      await filters.getByLabel("Search").fill(fixture.name);
      await filters.getByLabel("Minimum price ₹").fill("120");
      await filters.getByLabel("Maximum price ₹").fill("130");
      await filters.getByLabel("Availability").selectOption("in-stock");
      await filters.getByRole("button", { name: "Apply", exact: true }).click();

      await expect(page).toHaveURL(/\/shop\?.*q=.*minPrice=120.*maxPrice=130/);
      await expect(
        page.getByRole("link", { name: `View ${fixture.name}`, exact: true }),
      ).toBeVisible();

      await page.getByRole("link", { name: `View ${fixture.name}`, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/products/${fixture.slug}(?:\\?|$)`));
      await expect(page.getByRole("heading", { name: fixture.name, exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "Ask about this piece" })).toHaveAttribute(
        "href",
        new RegExp(`/enquiries/new\\?type=PRODUCT&product=`),
      );

      await page.goto(
        `/shop?q=${encodeURIComponent(fixture.name)}&minPrice=126&maxPrice=130`,
      );
      await expect(
        page.getByRole("link", { name: `View ${fixture.name}`, exact: true }),
      ).toHaveCount(0);
    } finally {
      await deleteBusinessProduct(fixture.productId);
    }
  });

  test("adds and removes a guest wishlist item and persists the empty state", async ({
    browser,
  }) => {
    const fixture = await createBusinessFixture("E2E-GUEST-WISHLIST", 1);
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();

    try {
      await page.goto(`/shop?q=${encodeURIComponent(fixture.name)}`);
      const addButton = page.getByRole("button", {
        name: `Add ${fixture.name} to wishlist`,
      });
      await expect(addButton).toBeEnabled();
      await addButton.click();

      const removeButton = page.getByRole("button", {
        name: `Remove ${fixture.name} from wishlist`,
      });
      await expect(removeButton).toHaveAttribute("aria-pressed", "true");

      await page.goto("/wishlist");
      await expect(page.getByRole("heading", { name: "Your wishlist", exact: true })).toBeVisible();
      await expect(page.getByText("1 piece saved for later.", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("link", { name: `View ${fixture.name}`, exact: true }),
      ).toBeVisible();

      await page
        .getByRole("button", { name: `Remove ${fixture.name} from wishlist` })
        .click();
      await expect(page.getByText("Nothing saved yet", { exact: true })).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem("crafty:wishlist:v1")))
        .toBe("[]");
    } finally {
      await context.close();
      await deleteBusinessProduct(fixture.productId);
    }
  });

  test("syncs a customer wishlist, shares it publicly, removes an item, and makes it private", async ({
    browser,
  }) => {
    const customer = await prisma.user.findUniqueOrThrow({
      where: { email: customerEmail },
    });
    const previousWishlist = await prisma.wishlist.findUnique({
      where: { userId: customer.id },
      include: { items: true },
    });
    const fixture = await createBusinessFixture("E2E-SHARED-WISHLIST", 1);
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();

    try {
      if (previousWishlist) {
        await prisma.wishlistItem.deleteMany({
          where: { wishlistId: previousWishlist.id },
        });
        await prisma.wishlist.update({
          where: { id: previousWishlist.id },
          data: { isPublic: false },
        });
      }

      await signIn(page, `/shop?q=${encodeURIComponent(fixture.name)}`);
      await page
        .getByRole("button", { name: `Add ${fixture.name} to wishlist` })
        .click();
      await expect(
        page.getByRole("button", { name: `Remove ${fixture.name} from wishlist` }),
      ).toHaveAttribute("aria-pressed", "true");

      await page.goto("/wishlist");
      await page.getByRole("button", { name: "Create share link", exact: true }).click();
      await expect(
        page.getByRole("button", { name: "Copy share link", exact: true }),
      ).toBeVisible();

      const wishlist = await prisma.wishlist.findUniqueOrThrow({
        where: { userId: customer.id },
      });
      expect(wishlist.isPublic).toBe(true);

      await page.goto(`/wishlists/${wishlist.shareToken}`);
      await expect(page.getByRole("heading", { name: wishlist.name, exact: true })).toBeVisible();
      await expect(
        page.getByRole("link", { name: `View ${fixture.name}`, exact: true }),
      ).toBeVisible();

      await page.goto("/wishlist");
      await page
        .getByRole("button", { name: `Remove ${fixture.name} from wishlist` })
        .click();
      await expect(page.getByText("Nothing saved yet", { exact: true })).toBeVisible();
      await expect
        .poll(() =>
          prisma.wishlistItem.count({
            where: { wishlistId: wishlist.id, productId: fixture.productId },
          }),
        )
        .toBe(0);

      await page.getByRole("button", { name: "Make private", exact: true }).click();
      await expect(
        page.getByRole("button", { name: "Create share link", exact: true }),
      ).toBeVisible();
      await expect
        .poll(async () =>
          (await prisma.wishlist.findUniqueOrThrow({ where: { id: wishlist.id } })).isPublic,
        )
        .toBe(false);

      const privateResponse = await page.goto(`/wishlists/${wishlist.shareToken}`);
      expect(privateResponse?.status()).toBe(404);
    } finally {
      await context.close();
      if (previousWishlist) {
        await prisma.wishlistItem.deleteMany({
          where: { wishlistId: previousWishlist.id },
        });
        if (previousWishlist.items.length) {
          await prisma.wishlistItem.createMany({
            data: previousWishlist.items.map((item) => ({
              id: item.id,
              wishlistId: item.wishlistId,
              productId: item.productId,
              createdAt: item.createdAt,
            })),
          });
        }
        await prisma.wishlist.update({
          where: { id: previousWishlist.id },
          data: {
            name: previousWishlist.name,
            shareToken: previousWishlist.shareToken,
            isPublic: previousWishlist.isPublic,
          },
        });
      } else {
        await prisma.wishlist.deleteMany({ where: { userId: customer.id } });
      }
      await deleteBusinessProduct(fixture.productId);
    }
  });
});
