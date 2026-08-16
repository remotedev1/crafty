import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SaleConflictError, cancelSale, completeSale, reserveSale } from "@/modules/sales/service";
import { cleanupSalesFixtures, createDraft, createSalesFixture } from "./sales-part4.helpers";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");
afterEach(cleanupSalesFixtures);

integration("Part 4 rollback and exact-once sales transitions", () => {
  it("rolls back completion completely when a later movement write fails", async () => {
    const f = await createSalesFixture([10]);
    const saleId = await createDraft(f, [4]);
    await reserveSale(saleId, 1, f.actorId);
    await expect(completeSale(saleId, 2, `missing-${randomUUID()}`)).rejects.toBeTruthy();
    const [sale, item, inv, stock, consume] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemIds[0]! } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: f.inventoryItemIds[0]!, type: "SALE_OUT" },
      }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "CONSUME" } }),
    ]);
    expect(sale.status).toBe("RESERVED");
    expect(sale.version).toBe(2);
    expect(item.reservedQuantity).toBe(4);
    expect(item.fulfilledQuantity).toBe(0);
    expect(inv).toMatchObject({ onHand: 10, reserved: 4, version: 2 });
    expect(stock).toHaveLength(0);
    expect(consume).toHaveLength(0);
  });

  it("rolls back cancellation if the release ledger cannot be written", async () => {
    const f = await createSalesFixture([9]);
    const saleId = await createDraft(f, [3]);
    await reserveSale(saleId, 1, f.actorId);
    await expect(cancelSale(saleId, 2, `missing-${randomUUID()}`)).rejects.toBeTruthy();
    const [sale, item, inv, releases] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.saleItem.findFirstOrThrow({ where: { saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemIds[0]! } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "RELEASE" } }),
    ]);
    expect(sale.status).toBe("RESERVED");
    expect(item.reservedQuantity).toBe(3);
    expect(inv.reserved).toBe(3);
    expect(releases).toHaveLength(0);
  });

  it("allows only one of concurrent duplicate completion attempts to mutate stock", async () => {
    const f = await createSalesFixture([8]);
    const saleId = await createDraft(f, [3]);
    await reserveSale(saleId, 1, f.actorId);
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => completeSale(saleId, 2, f.actorId)),
    );
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const [inv, stock, consume, sale] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemIds[0]! } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: f.inventoryItemIds[0]!, type: "SALE_OUT" },
      }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "CONSUME" } }),
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
    ]);
    expect(inv).toMatchObject({ onHand: 5, reserved: 0 });
    expect(stock).toHaveLength(1);
    expect(consume).toHaveLength(1);
    expect(sale.status).toBe("COMPLETED");
  });

  it("allows only one terminal transition when complete and cancel race on the same RESERVED sale", async () => {
    const f = await createSalesFixture([8]);
    const saleId = await createDraft(f, [3]);
    await reserveSale(saleId, 1, f.actorId);
    const results = await Promise.allSettled([
      completeSale(saleId, 2, f.actorId),
      cancelSale(saleId, 2, f.actorId),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const [sale, inv, stock, release, consume] = await Promise.all([
      prisma.sale.findUniqueOrThrow({ where: { id: saleId } }),
      prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemIds[0]! } }),
      prisma.inventoryMovement.findMany({
        where: { inventoryItemId: f.inventoryItemIds[0]!, type: "SALE_OUT" },
      }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "RELEASE" } }),
      prisma.inventoryReservationMovement.findMany({ where: { saleId, type: "CONSUME" } }),
    ]);
    expect(["COMPLETED", "CANCELLED"]).toContain(sale.status);
    if (sale.status === "COMPLETED") {
      expect(inv).toMatchObject({ onHand: 5, reserved: 0 });
      expect(stock).toHaveLength(1);
      expect(consume).toHaveLength(1);
      expect(release).toHaveLength(0);
    } else {
      expect(inv).toMatchObject({ onHand: 8, reserved: 0 });
      expect(stock).toHaveLength(0);
      expect(release).toHaveLength(1);
      expect(consume).toHaveLength(0);
    }
  });

  it("rejects stale operations without creating extra ledger or audit effects", async () => {
    const f = await createSalesFixture([10]);
    const saleId = await createDraft(f, [2]);
    await reserveSale(saleId, 1, f.actorId);
    const before = await prisma.auditLog.count({ where: { entity: "sale", entityId: saleId } });
    await expect(completeSale(saleId, 1, f.actorId)).rejects.toBeInstanceOf(SaleConflictError);
    expect(await prisma.auditLog.count({ where: { entity: "sale", entityId: saleId } })).toBe(
      before,
    );
    expect(
      await prisma.inventoryMovement.count({ where: { inventoryItemId: f.inventoryItemIds[0]! } }),
    ).toBe(0);
  });
});
