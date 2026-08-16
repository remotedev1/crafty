import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";

export type BusinessFixture = {
  productId: string;
  variantId: string;
  sku: string;
  slug: string;
  name: string;
};

export async function createBusinessFixture(prefix = "E2E", stock = 0): Promise<BusinessFixture> {
  const suffix = randomUUID().slice(0, 8);
  const name = `${prefix} Product ${suffix}`;
  const slug = `${prefix.toLowerCase()}-${suffix}`;
  const sku = `${prefix}-${suffix}`.toUpperCase();
  const product = await prisma.product.create({
    data: {
      name,
      slug,
      baseSku: `${sku}-BASE`,
      shortDescription: "Playwright business workflow fixture",
      status: "PUBLISHED",
      publishedAt: new Date(),
      variants: {
        create: {
          name: "Default",
          sku,
          priceInPaise: 12_500,
          costInPaise: 5_000,
          status: "ACTIVE",
          isDefault: true,
          inventory: { create: { onHand: stock, reserved: 0, version: 1 } },
        },
      },
    },
    include: { variants: true },
  });
  return { productId: product.id, variantId: product.variants[0]!.id, sku, slug, name };
}

export async function prepareDummyCommerce() {
  const before = await prisma.commerceSettings.findUnique({ where: { id: "default" } });
  await prisma.commerceSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      reservationMinutes: 20,
      maximumItemQuantity: 10,
    },
    update: {
      onlineStoreEnabled: true,
      enabledProviders: ["dummy"],
      defaultProviderKey: "dummy",
      reservationMinutes: 20,
      maximumItemQuantity: 10,
    },
  });
  return async () => {
    if (!before) return;
    await prisma.commerceSettings.update({
      where: { id: "default" },
      data: {
        onlineStoreEnabled: before.onlineStoreEnabled,
        enabledProviders: before.enabledProviders,
        defaultProviderKey: before.defaultProviderKey,
        flatShippingInPaise: before.flatShippingInPaise,
        freeShippingThresholdPaise: before.freeShippingThresholdPaise,
        taxRateBps: before.taxRateBps,
        reservationMinutes: before.reservationMinutes,
        maximumItemQuantity: before.maximumItemQuantity,
      },
    });
  };
}

export async function inventoryFor(variantId: string) {
  return prisma.inventoryItem.findUniqueOrThrow({ where: { variantId } });
}
