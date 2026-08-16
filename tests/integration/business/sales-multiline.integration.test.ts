import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  SaleConflictError,
  cancelSale,
  completeSale,
  createSale,
  reserveSale,
} from "@/modules/sales/service";
import { cleanupSalesFixtures, createDraft, createSalesFixture } from "./sales-part4.helpers";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");
afterEach(cleanupSalesFixtures);

integration("Part 4 multi-line sale integrity", () => {
  it("reserves every line atomically and reconciles reservation ledger totals", async () => {
    const f = await createSalesFixture([10, 12, 14]);
    const saleId = await createDraft(f, [2, 3, 4]);
    await reserveSale(saleId, 1, f.actorId);
    const [items, inventories, ledger] = await Promise.all([
      prisma.saleItem.findMany({ where: { saleId }, orderBy: { variantId: "asc" } }),
      prisma.inventoryItem.findMany({ where: { id: { in: f.inventoryItemIds } } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId } }),
    ]);
    expect(items.reduce((n, x) => n + x.reservedQuantity, 0)).toBe(9);
    expect(inventories.reduce((n, x) => n + x.reserved, 0)).toBe(9);
    expect(
      ledger.filter((x) => x.type === "RESERVE").reduce((n, x) => n + x.quantityDelta, 0),
    ).toBe(9);
    expect(ledger).toHaveLength(3);
  });

  it("completes a multi-line reserved sale with one SALE_OUT and one CONSUME per line", async () => {
    const f = await createSalesFixture([10, 10, 10]);
    const saleId = await createDraft(f, [1, 2, 3]);
    await reserveSale(saleId, 1, f.actorId);
    await completeSale(saleId, 2, f.actorId);
    const [sale, items, inv, stock, reservations] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findMany({ where: { saleId } }),
      prisma.inventoryItem.findMany({ where: { id: { in: f.inventoryItemIds } } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: { in: f.inventoryItemIds }, type: "SALE_OUT" },
      }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "CONSUME" } }),
    ]);
    expect(sale.status).toBe("COMPLETED");
    expect(items.reduce((n, x) => n + x.fulfilledQuantity, 0)).toBe(6);
    expect(items.every((x) => x.reservedQuantity === 0)).toBe(true);
    expect(inv.reduce((n, x) => n + x.onHand, 0)).toBe(24);
    expect(inv.every((x) => x.reserved === 0)).toBe(true);
    expect(stock).toHaveLength(3);
    expect(reservations).toHaveLength(3);
  });

  it("cancels a multi-line reserved sale and releases every reservation without stock-out", async () => {
    const f = await createSalesFixture([8, 9]);
    const saleId = await createDraft(f, [3, 4]);
    await reserveSale(saleId, 1, f.actorId);
    await cancelSale(saleId, 2, f.actorId);
    const [inv, releases, stock] = await Promise.all([
      prisma.inventoryItem.findMany({ where: { id: { in: f.inventoryItemIds } } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "RELEASE" } }),
      prisma.inventoryMovement.findMany({ where: { inventoryItemId: { in: f.inventoryItemIds } } }),
    ]);
    expect(inv.map((x) => x.onHand).sort((a, b) => a - b)).toEqual([8, 9]);
    expect(inv.every((x) => x.reserved === 0)).toBe(true);
    expect(releases).toHaveLength(2);
    expect(stock).toHaveLength(0);
  });

  it("preserves SKU/product/variant/price snapshots after the catalogue changes", async () => {
    const f = await createSalesFixture([10]);
    const saleId = await createDraft(f, [2]);
    const before = await prisma.saleItem.findFirstOrThrow({ where: { saleId } });
    await prisma.product.update({
      where: { id: f.productIds[0]! },
      data: { name: "Renamed Product" },
    });
    await prisma.productVariant.update({
      where: { id: f.variantIds[0]! },
      data: { name: "Renamed Variant", sku: `RENAMED-${Date.now()}`, priceInPaise: 99_999 },
    });
    const after = await prisma.saleItem.findFirstOrThrow({ where: { saleId } });
    expect(after.productNameSnapshot).toBe(before.productNameSnapshot);
    expect(after.variantNameSnapshot).toBe(before.variantNameSnapshot);
    expect(after.skuSnapshot).toBe(before.skuSnapshot);
    expect(after.unitPriceInPaise).toBe(before.unitPriceInPaise);
  });

  it("rejects invalid discount/overpayment before persisting any sale rows", async () => {
    const f = await createSalesFixture([10]);
    const before = await prisma.sale.count({ where: { createdById: f.actorId } });
    await expect(
      createSale(
        {
          channel: "ADMIN",
          discountInPaise: 10_001,
          taxInPaise: 0,
          paidInPaise: 0,
          items: [{ variantId: f.variantIds[0]!, quantity: 1 }],
        },
        f.actorId,
      ),
    ).rejects.toBeInstanceOf(SaleConflictError);
    await expect(
      createSale(
        {
          channel: "ADMIN",
          discountInPaise: 0,
          taxInPaise: 0,
          paidInPaise: 10_001,
          paymentMethod: "CASH",
          items: [{ variantId: f.variantIds[0]!, quantity: 1 }],
        },
        f.actorId,
      ),
    ).rejects.toBeInstanceOf(SaleConflictError);
    expect(await prisma.sale.count({ where: { createdById: f.actorId } })).toBe(before);
  });
});
