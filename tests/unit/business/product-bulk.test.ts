import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: mocks.transaction,
  },
}));

import {
  BulkProductError,
  bulkUpdateProducts,
} from "@/modules/products/bulk";

function activeProduct(id: string) {
  return {
    id,
    name: `Product ${id}`,
    status: "DRAFT",
    statusBeforeArchive: null,
    deletedAt: null,
    shortDescription: "Ready",
    primaryCategoryId: "cat-1",
    media: [{ id: `media-${id}` }],
    variants: [],
  };
}

function mockTransaction<Tx>(tx: Tx) {
  mocks.transaction.mockImplementation(async (callback: (tx: Tx) => unknown) => callback(tx));
}

describe("product bulk operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects an empty selection before opening a transaction", async () => {
    await expect(
      bulkUpdateProducts([], { type: "SET_FEATURED", featured: true }, "actor-1"),
    ).rejects.toThrow("Select at least one product.");

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("trims and de-duplicates ids before enforcing the selection", async () => {
    const tx = {
      product: {
        findMany: vi.fn().mockResolvedValue([activeProduct("p1"), activeProduct("p2")]),
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    mockTransaction(tx);

    await expect(
      bulkUpdateProducts(
        [" p1 ", "p1", "", " p2"],
        { type: "SET_FEATURED", featured: true },
        "actor-1",
      ),
    ).resolves.toBe(2);

    expect(tx.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["p1", "p2"] } },
      }),
    );
    expect(tx.product.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["p1", "p2"] }, deletedAt: null },
      data: {
        isFeatured: true,
        updatedById: "actor-1",
        version: { increment: 1 },
      },
    });
  });

  it("rejects more than 100 unique products", async () => {
    const ids = Array.from({ length: 101 }, (_, index) => `p-${index}`);

    await expect(
      bulkUpdateProducts(ids, { type: "ARCHIVE" }, "actor-1"),
    ).rejects.toThrow("A bulk operation can change at most 100 products.");

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it.each([-90.01, 500.01, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid price adjustment %s",
    async (percentage) => {
      await expect(
        bulkUpdateProducts(
          ["p1"],
          { type: "ADJUST_PRICE", percentage },
          "actor-1",
        ),
      ).rejects.toThrow("Price adjustment must be between -90% and 500%.");

      expect(mocks.transaction).not.toHaveBeenCalled();
    },
  );

  it.each([-90, 0, 500])(
    "accepts boundary price adjustment %s",
    async (percentage) => {
      const tx = {
        product: {
          findMany: vi.fn().mockResolvedValue([activeProduct("p1")]),
          update: vi.fn().mockResolvedValue({}),
        },
        productVariant: { update: vi.fn().mockResolvedValue({}) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      mockTransaction(tx);

      await expect(
        bulkUpdateProducts(
          ["p1"],
          { type: "ADJUST_PRICE", percentage },
          "actor-1",
        ),
      ).resolves.toBe(1);
    },
  );

  it("fails with 409 when one selected product no longer exists", async () => {
    const tx = {
      product: { findMany: vi.fn().mockResolvedValue([activeProduct("p1")]) },
    };
    mockTransaction(tx);

    try {
      await bulkUpdateProducts(
        ["p1", "p2"],
        { type: "SET_FEATURED", featured: true },
        "actor-1",
      );
      throw new Error("Expected BulkProductError");
    } catch (error) {
      expect(error).toBeInstanceOf(BulkProductError);
      expect((error as BulkProductError).statusCode).toBe(409);
      expect((error as Error).message).toContain("no longer exist");
    }
  });

  it("rejects featuring archived products", async () => {
    const archived = { ...activeProduct("p1"), deletedAt: new Date() };
    const tx = {
      product: {
        findMany: vi.fn().mockResolvedValue([archived]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };
    mockTransaction(tx);

    await expect(
      bulkUpdateProducts(
        ["p1"],
        { type: "SET_FEATURED", featured: true },
        "actor-1",
      ),
    ).rejects.toThrow("Archived products cannot be featured.");
  });

  it("rejects publishing products that are not publishable", async () => {
    const invalid = {
      ...activeProduct("p1"),
      shortDescription: null,
      primaryCategoryId: null,
      media: [],
    };
    const tx = {
      product: { findMany: vi.fn().mockResolvedValue([invalid]) },
    };
    mockTransaction(tx);

    await expect(
      bulkUpdateProducts(
        ["p1"],
        { type: "SET_STATUS", status: "PUBLISHED" },
        "actor-1",
      ),
    ).rejects.toThrow(
      "1 selected product(s) are missing a primary category, short description, or cover image.",
    );
  });

  it("records a bulk audit event after a successful change", async () => {
    const tx = {
      product: {
        findMany: vi.fn().mockResolvedValue([activeProduct("p1")]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    mockTransaction(tx);

    await bulkUpdateProducts(
      ["p1"],
      { type: "SET_FEATURED", featured: true },
      "actor-1",
    );

    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "UPDATE",
        entity: "product_bulk_update",
        userId: "actor-1",
        metadata: expect.objectContaining({
          ids: ["p1"],
          count: 1,
        }),
      }),
    });
  });
});
