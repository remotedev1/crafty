import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  productFindMany: vi.fn(),
  productCount: vi.fn(),
  categoryFindMany: vi.fn(),
  brandFindMany: vi.fn(),
  collectionFindMany: vi.fn(),
  materialFindMany: vi.fn(),
  colorFindMany: vi.fn(),
  tagFindMany: vi.fn(),
  labelFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    product: {
      findMany: mocks.productFindMany,
      count: mocks.productCount,
    },
    category: { findMany: mocks.categoryFindMany },
    brand: { findMany: mocks.brandFindMany },
    collection: { findMany: mocks.collectionFindMany },
    material: { findMany: mocks.materialFindMany },
    color: { findMany: mocks.colorFindMany },
    tag: { findMany: mocks.tagFindMany },
    productLabel: { findMany: mocks.labelFindMany },
  },
}));

import {
  getProductCounts,
  getProductEditorOptions,
  listProducts,
} from "@/modules/products/repository";

describe("product repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("clamps page and page size and excludes archived products by default", async () => {
    mocks.productFindMany.mockResolvedValue([]);
    mocks.productCount.mockResolvedValue(0);

    const result = await listProducts({ page: -4, pageSize: 1 });

    expect(result).toEqual({
      items: [],
      total: 0,
      page: 1,
      pageSize: 5,
      pageCount: 1,
    });

    expect(mocks.productFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deletedAt: null },
        skip: 0,
        take: 5,
      }),
    );
    expect(mocks.productCount).toHaveBeenCalledWith({
      where: { deletedAt: null },
    });
  });

  it("caps page size at 100", async () => {
    mocks.productFindMany.mockResolvedValue([]);
    mocks.productCount.mockResolvedValue(0);

    await listProducts({ page: 2, pageSize: 999 });

    expect(mocks.productFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 100, take: 100 }),
    );
  });

  it("builds status, category, archive and search constraints", async () => {
    mocks.productFindMany.mockResolvedValue([]);
    mocks.productCount.mockResolvedValue(0);

    await listProducts({
      query: "  black shirt  ",
      status: "PUBLISHED",
      categoryId: "cat-1",
      includeArchived: true,
    });

    const call = mocks.productFindMany.mock.calls[0]?.[0];
    expect(call.where).toMatchObject({
      status: "PUBLISHED",
      AND: expect.any(Array),
    });
    expect(call.where).not.toHaveProperty("deletedAt");
    expect(call.where.AND).toHaveLength(2);

    expect(call.where.AND[0]).toEqual({
      OR: [{ primaryCategoryId: "cat-1" }, { categories: { some: { categoryId: "cat-1" } } }],
    });

    expect(call.where.AND[1]).toMatchObject({
      OR: expect.arrayContaining([
        { name: { contains: "black shirt", mode: "insensitive" } },
        { slug: { contains: "black shirt", mode: "insensitive" } },
        { baseSku: { contains: "black shirt", mode: "insensitive" } },
      ]),
    });
  });

  it("maps list rows to UI-safe product summaries", async () => {
    const updatedAt = new Date("2026-09-01T10:00:00.000Z");
    mocks.productFindMany.mockResolvedValue([
      {
        id: "p1",
        name: "Classic Shirt",
        slug: "classic-shirt",
        baseSku: "CLASSIC-SHIRT",
        status: "PUBLISHED",
        isFeatured: true,
        deletedAt: null,
        updatedAt,
        primaryCategory: { name: "Shirts" },
        media: [
          {
            mediaAsset: {
              url: "https://example.com/full.jpg",
              thumbnailUrl: "https://example.com/thumb.jpg",
            },
          },
        ],
        variants: [{ priceInPaise: 120000 }, { priceInPaise: 99900 }],
      },
    ]);
    mocks.productCount.mockResolvedValue(1);

    const result = await listProducts({});

    expect(result.items[0]).toEqual({
      id: "p1",
      name: "Classic Shirt",
      slug: "classic-shirt",
      baseSku: "CLASSIC-SHIRT",
      status: "PUBLISHED",
      isFeatured: true,
      deletedAt: null,
      primaryCategory: "Shirts",
      coverUrl: "https://example.com/thumb.jpg",
      variantCount: 2,
      minimumPriceInPaise: 99900,
      maximumPriceInPaise: 120000,
      updatedAt,
    });
  });

  it("falls back to the full media URL when thumbnail is missing", async () => {
    mocks.productFindMany.mockResolvedValue([
      {
        id: "p1",
        name: "Classic Shirt",
        slug: "classic-shirt",
        baseSku: "CLASSIC-SHIRT",
        status: "DRAFT",
        isFeatured: false,
        deletedAt: null,
        updatedAt: new Date(),
        primaryCategory: null,
        media: [{ mediaAsset: { url: "https://example.com/full.jpg", thumbnailUrl: null } }],
        variants: [],
      },
    ]);
    mocks.productCount.mockResolvedValue(1);

    const result = await listProducts({});

    expect(result.items[0]?.coverUrl).toBe("https://example.com/full.jpg");
    expect(result.items[0]?.minimumPriceInPaise).toBeNull();
    expect(result.items[0]?.maximumPriceInPaise).toBeNull();
  });

  it("returns all dashboard product counts", async () => {
    mocks.productCount
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(5);

    await expect(getProductCounts()).resolves.toEqual({
      total: 10,
      published: 4,
      draft: 2,
      scheduled: 1,
      hidden: 3,
      archived: 2,
      featured: 5,
    });

    expect(mocks.productCount).toHaveBeenCalledTimes(7);
  });

  it("maps editor taxonomy records into product options", async () => {
    mocks.categoryFindMany.mockResolvedValue([
      { id: "c1", name: "Shirts", path: "Clothing / Shirts", depth: 1 },
    ]);
    mocks.brandFindMany.mockResolvedValue([
      { id: "b1", name: "Crafty Studio", slug: "crafty-studio" },
    ]);
    mocks.collectionFindMany.mockResolvedValue([{ id: "co1", name: "Summer", slug: "summer" }]);
    mocks.materialFindMany.mockResolvedValue([
      { id: "m1", name: "Cotton", composition: "100% Cotton" },
    ]);
    mocks.colorFindMany.mockResolvedValue([{ id: "cl1", name: "Black", hexCode: "#000000" }]);
    mocks.tagFindMany.mockResolvedValue([{ id: "t1", name: "New", slug: "new" }]);
    mocks.labelFindMany.mockResolvedValue([
      {
        id: "l1",
        name: "Bestseller",
        badgeText: "Best",
        backgroundColor: "#111111",
      },
    ]);

    await expect(getProductEditorOptions()).resolves.toEqual({
      categories: [{ id: "c1", name: "Shirts", subtitle: "Clothing / Shirts" }],
      brands: [{ id: "b1", name: "Crafty Studio", subtitle: "crafty-studio" }],
      collections: [{ id: "co1", name: "Summer", subtitle: "/summer" }],
      materials: [{ id: "m1", name: "Cotton", subtitle: "100% Cotton" }],
      colors: [{ id: "cl1", name: "Black", swatch: "#000000" }],
      tags: [{ id: "t1", name: "New", subtitle: "new" }],
      labels: [
        {
          id: "l1",
          name: "Bestseller",
          subtitle: "Best",
          swatch: "#111111",
        },
      ],
    });
  });
});
