import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { reserveSale } from "@/modules/sales/service";
import { cleanupSalesFixtures, createDraft, createSalesFixture } from "./sales-part4.helpers";

const integration = describe.runIf(process.env.RUN_DB_INTEGRATION_TESTS === "true");
afterEach(cleanupSalesFixtures);

integration("Part 4 reservation concurrency", () => {
  it("prevents two sales from reserving more units than are available", async () => {
    const f = await createSalesFixture([5]);
    const a = await createDraft(f, [3]);
    const b = await createDraft(f, [3]);
    const r = await Promise.allSettled([
      reserveSale(a, 1, f.actorId),
      reserveSale(b, 1, f.actorId),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const inv = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemIds[0]! },
    });
    expect(inv).toMatchObject({ onHand: 5, reserved: 3 });
    expect(
      await prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemIds[0]!, type: "RESERVE" },
      }),
    ).toBe(1);
  }, 60_000);

  it("commits all legitimate concurrent reservations when aggregate stock is sufficient", async () => {
    const f = await createSalesFixture([20]);
    const sales = [] as string[];
    for (let i = 0; i < 10; i += 1) sales.push(await createDraft(f, [2]));
    const r = await Promise.allSettled(sales.map((id) => reserveSale(id, 1, f.actorId)));
    expect(r.every((x) => x.status === "fulfilled")).toBe(true);
    const inv = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemIds[0]! },
    });
    expect(inv).toMatchObject({ onHand: 20, reserved: 20 });
    expect(
      await prisma.inventoryReservationMovement.count({
        where: { inventoryItemId: f.inventoryItemIds[0]!, type: "RESERVE" },
      }),
    ).toBe(10);
  }, 60_000);

  it("rejects the next reservation after concurrent reservations consume all availability", async () => {
    const f = await createSalesFixture([20]);
    const sales = [] as string[];
    for (let i = 0; i < 10; i += 1) sales.push(await createDraft(f, [2]));
    const initial = await Promise.allSettled(sales.map((id) => reserveSale(id, 1, f.actorId)));
    expect(initial.every((result) => result.status === "fulfilled")).toBe(true);
    const extra = await createDraft(f, [1]);
    await expect(reserveSale(extra, 1, f.actorId)).rejects.toBeTruthy();
    const inv = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: f.inventoryItemIds[0]! },
    });
    expect(inv).toMatchObject({ onHand: 20, reserved: 20 });
  }, 60_000);

  it("maintains reservation ledger arithmetic through 25 one-unit concurrent reservations", async () => {
    const f = await createSalesFixture([25]);
    const sales = [] as string[];
    for (let i = 0; i < 25; i += 1) sales.push(await createDraft(f, [1]));
    const r = await Promise.allSettled(sales.map((id) => reserveSale(id, 1, f.actorId)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(25);
    const movements = await prisma.inventoryReservationMovement.findMany({
      where: { inventoryItemId: f.inventoryItemIds[0]!, type: "RESERVE" },
      orderBy: { occurredAt: "asc" },
    });
    expect(movements).toHaveLength(25);
    expect(movements.reduce((n, x) => n + x.quantityDelta, 0)).toBe(25);
    expect(
      (await prisma.inventoryItem.findUniqueOrThrow({ where: { id: f.inventoryItemIds[0]! } }))
        .reserved,
    ).toBe(25);
  }, 60_000);
});
