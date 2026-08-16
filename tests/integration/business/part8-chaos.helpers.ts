import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { createSale } from "@/modules/sales/service";
import { createCheckout } from "@/modules/commerce/service";

export type Part8Fixture = {
  actorId: string;
  customerId: string;
  productId: string;
  variantId: string;
  inventoryItemId: string;
  saleIds: string[];
  checkoutKeys: string[];
  orderIds: string[];
};

export const part8Fixtures: Part8Fixture[] = [];

export async function createPart8Fixture(stock = 20, priceInPaise = 10_000) {
  const suffix = randomUUID();
  const [actor, customer] = await Promise.all([
    prisma.user.create({
      data: {
        name: `P8 Actor ${suffix}`,
        email: `p8-actor-${suffix}@example.invalid`,
        emailVerified: true,
      },
      select: { id: true },
    }),
    prisma.user.create({
      data: {
        name: `P8 Customer ${suffix}`,
        email: `p8-customer-${suffix}@example.invalid`,
        emailVerified: true,
      },
      select: { id: true },
    }),
  ]);
  const product = await prisma.product.create({
    data: {
      name: `P8 Product ${suffix}`,
      slug: `p8-product-${suffix}`,
      baseSku: `P8-${suffix}`,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 60_000),
      createdById: actor.id,
      updatedById: actor.id,
    },
    select: { id: true },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `P8-V-${suffix}`,
      priceInPaise,
      costInPaise: Math.floor(priceInPaise / 2),
      status: "ACTIVE",
      isDefault: true,
    },
    select: { id: true },
  });
  const inventory = await prisma.inventoryItem.create({
    data: {
      variantId: variant.id,
      onHand: stock,
      reserved: 0,
      reorderPoint: 2,
      targetStock: Math.max(stock, 20),
    },
    select: { id: true },
  });
  const fixture: Part8Fixture = {
    actorId: actor.id,
    customerId: customer.id,
    productId: product.id,
    variantId: variant.id,
    inventoryItemId: inventory.id,
    saleIds: [],
    checkoutKeys: [],
    orderIds: [],
  };
  part8Fixtures.push(fixture);
  return fixture;
}

export async function createPart8Sale(fixture: Part8Fixture, quantity: number) {
  const saleId = await createSale(
    {
      channel: "ADMIN",
      customerName: "P8 Concurrent Customer",
      discountInPaise: 0,
      taxInPaise: 0,
      paidInPaise: 0,
      items: [{ variantId: fixture.variantId, quantity }],
    },
    fixture.actorId,
  );
  fixture.saleIds.push(saleId);
  return saleId;
}

export function checkoutInput(
  fixture: Part8Fixture,
  quantity: number,
  key = `p8-checkout-${randomUUID()}`,
) {
  fixture.checkoutKeys.push(key);
  return {
    checkoutKey: key,
    providerKey: "dummy",
    lines: [{ variantId: fixture.variantId, quantity }],
    address: {
      name: "P8 Customer",
      email: "p8@example.invalid",
      phone: "+919876543210",
      line1: "8 Chaos Street",
      line2: null,
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "IN",
    },
    notes: "Part 8 concurrency/stress test",
  } as const;
}

export async function createPart8Checkout(fixture: Part8Fixture, quantity: number, key?: string) {
  const result = await createCheckout(
    fixture.customerId,
    checkoutInput(fixture, quantity, key),
    "http://localhost:3000",
  );
  fixture.orderIds.push(result.orderId);
  return result;
}

export async function cleanupPart8Fixtures() {
  for (const fixture of part8Fixtures.splice(0).reverse()) {
    const orderWhere =
      fixture.orderIds.length || fixture.checkoutKeys.length
        ? {
            OR: [
              ...(fixture.orderIds.length ? [{ id: { in: fixture.orderIds } }] : []),
              ...(fixture.checkoutKeys.length
                ? [{ checkoutKey: { in: fixture.checkoutKeys } }]
                : []),
            ],
          }
        : null;
    const orders = orderWhere
      ? await prisma.onlineOrder
          .findMany({ where: orderWhere, select: { id: true, saleId: true } })
          .catch(() => [] as Array<{ id: string; saleId: string | null }>)
      : [];
    const orderIds = [...new Set([...fixture.orderIds, ...orders.map((o) => o.id)])];
    const linkedSaleIds = orders.flatMap((o) => (o.saleId ? [o.saleId] : []));
    const saleIds = [...new Set([...fixture.saleIds, ...linkedSaleIds])];

    const saleItemIds = saleIds.length
      ? (
          await prisma.saleItem
            .findMany({ where: { saleId: { in: saleIds } }, select: { id: true } })
            .catch(() => [] as Array<{ id: string }>)
        ).map(({ id }) => id)
      : [];

    await prisma.inventoryReservationMovement
      .deleteMany({
        where: {
          OR: [
            { inventoryItemId: fixture.inventoryItemId },
            ...(saleIds.length ? [{ saleId: { in: saleIds } }] : []),
            ...(saleItemIds.length ? [{ saleItemId: { in: saleItemIds } }] : []),
          ],
        },
      })
      .catch(() => undefined);

    if (saleIds.length) {
      await prisma.saleReturnItem
        .deleteMany({ where: { saleReturn: { saleId: { in: saleIds } } } })
        .catch(() => undefined);
      await prisma.saleReturn
        .deleteMany({ where: { saleId: { in: saleIds } } })
        .catch(() => undefined);
      await prisma.saleItem
        .deleteMany({ where: { saleId: { in: saleIds } } })
        .catch(() => undefined);
    }
    if (orderIds.length) {
      await prisma.paymentRefund
        .deleteMany({ where: { orderId: { in: orderIds } } })
        .catch(() => undefined);
      await prisma.paymentAttempt
        .deleteMany({ where: { orderId: { in: orderIds } } })
        .catch(() => undefined);
      await prisma.onlineOrderEvent
        .deleteMany({ where: { orderId: { in: orderIds } } })
        .catch(() => undefined);
      await prisma.onlineOrderItem
        .deleteMany({ where: { orderId: { in: orderIds } } })
        .catch(() => undefined);
      await prisma.onlineOrder
        .deleteMany({ where: { id: { in: orderIds } } })
        .catch(() => undefined);
    }
    if (saleIds.length)
      await prisma.sale.deleteMany({ where: { id: { in: saleIds } } }).catch(() => undefined);

    await prisma.inventoryMovement
      .deleteMany({ where: { inventoryItemId: fixture.inventoryItemId } })
      .catch(() => undefined);
    await prisma.inventoryItem
      .deleteMany({ where: { id: fixture.inventoryItemId } })
      .catch(() => undefined);
    await prisma.productVariant
      .deleteMany({ where: { id: fixture.variantId } })
      .catch(() => undefined);
    await prisma.product.deleteMany({ where: { id: fixture.productId } }).catch(() => undefined);
    await prisma.auditLog
      .deleteMany({ where: { userId: { in: [fixture.actorId, fixture.customerId] } } })
      .catch(() => undefined);
    await prisma.user
      .deleteMany({ where: { id: { in: [fixture.actorId, fixture.customerId] } } })
      .catch(() => undefined);
  }
}
