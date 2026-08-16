import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { createSale } from "@/modules/sales/service";

export type SalesFixture = {
  actorId: string;
  productIds: string[];
  variantIds: string[];
  inventoryItemIds: string[];
  saleIds: string[];
};

export const salesFixtures: SalesFixture[] = [];

export async function createSalesFixture(stocks: number[] = [20]) {
  const suffix = randomUUID();
  const actor = await prisma.user.create({
    data: {
      name: `P4 Sales ${suffix}`,
      email: `p4-sales-${suffix}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  const fixture: SalesFixture = {
    actorId: actor.id,
    productIds: [],
    variantIds: [],
    inventoryItemIds: [],
    saleIds: [],
  };
  for (let i = 0; i < stocks.length; i += 1) {
    const product = await prisma.product.create({
      data: {
        name: `P4 Product ${i} ${suffix}`,
        slug: `p4-product-${i}-${suffix}`,
        baseSku: `P4-${i}-${suffix}`,
        status: "PUBLISHED",
        createdById: actor.id,
        updatedById: actor.id,
      },
      select: { id: true },
    });
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        name: "Default",
        sku: `P4-V-${i}-${suffix}`,
        priceInPaise: 10_000 + i * 2_500,
        costInPaise: 4_000 + i * 500,
        status: "ACTIVE",
        isDefault: true,
      },
      select: { id: true },
    });
    const inventory = await prisma.inventoryItem.create({
      data: {
        variantId: variant.id,
        onHand: stocks[i]!,
        reserved: 0,
        reorderPoint: 2,
        targetStock: 20,
      },
      select: { id: true },
    });
    fixture.productIds.push(product.id);
    fixture.variantIds.push(variant.id);
    fixture.inventoryItemIds.push(inventory.id);
  }
  salesFixtures.push(fixture);
  return fixture;
}

export async function createDraft(
  fixture: SalesFixture,
  quantities: number[],
  opts: { discountInPaise?: number; taxInPaise?: number; paidInPaise?: number } = {},
) {
  const saleId = await createSale(
    {
      channel: "ADMIN",
      customerName: "Part 4 Customer",
      discountInPaise: opts.discountInPaise ?? 0,
      taxInPaise: opts.taxInPaise ?? 0,
      paidInPaise: opts.paidInPaise ?? 0,
      ...(opts.paidInPaise ? { paymentMethod: "CASH" as const } : {}),
      items: quantities.map((quantity, index) => ({
        variantId: fixture.variantIds[index]!,
        quantity,
      })),
    },
    fixture.actorId,
  );
  fixture.saleIds.push(saleId);
  return saleId;
}

export async function cleanupSalesFixtures() {
  for (const f of salesFixtures.splice(0).reverse()) {
    const saleItemIds = f.saleIds.length
      ? (
          await prisma.saleItem.findMany({
            where: { saleId: { in: f.saleIds } },
            select: { id: true },
          })
        ).map(({ id }) => id)
      : [];

    // Ledger/history rows use RESTRICT and must be removed before sale items or inventory.
    await prisma.inventoryReservationMovement.deleteMany({
      where: {
        OR: [
          ...(f.saleIds.length ? [{ saleId: { in: f.saleIds } }] : []),
          ...(saleItemIds.length ? [{ saleItemId: { in: saleItemIds } }] : []),
          ...(f.inventoryItemIds.length ? [{ inventoryItemId: { in: f.inventoryItemIds } }] : []),
        ],
      },
    });

    if (f.saleIds.length) {
      await prisma.saleReturnItem.deleteMany({
        where: { saleReturn: { saleId: { in: f.saleIds } } },
      });
      await prisma.saleReturn.deleteMany({ where: { saleId: { in: f.saleIds } } });
      await prisma.saleItem.deleteMany({ where: { saleId: { in: f.saleIds } } });
      await prisma.sale.deleteMany({ where: { id: { in: f.saleIds } } });
    }

    await prisma.auditLog.deleteMany({
      where: { OR: [{ entityId: { in: f.saleIds } }, { userId: f.actorId }] },
    });
    await prisma.inventoryMovement.deleteMany({
      where: { inventoryItemId: { in: f.inventoryItemIds } },
    });
    await prisma.inventoryItem.deleteMany({ where: { id: { in: f.inventoryItemIds } } });
    await prisma.productVariant.deleteMany({ where: { id: { in: f.variantIds } } });
    await prisma.product.deleteMany({ where: { id: { in: f.productIds } } });
    await prisma.user.deleteMany({ where: { id: f.actorId } });
  }
}
