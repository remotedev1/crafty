import { beforeEach, describe, expect, it, vi } from "vitest";

type TestAccess = {
  sessionId: string;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    status: "ACTIVE";
    roles: string[];
    permissions: string[];
  };
};

const mocks = vi.hoisted(() => ({
  access: null as TestAccess | null,
  category: {
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
    reorder: vi.fn(),
  },
  masterData: {
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
    reorder: vi.fn(),
  },
  product: {
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
    updateVariantMedia: vi.fn(),
  },
}));

vi.mock("@/modules/auth/access", () => ({
  requirePermission: vi.fn(async (permission: string) => {
    const access = mocks.access;
    if (
      !access ||
      (!access.user.roles.includes("SUPER_ADMIN") && !access.user.permissions.includes(permission))
    ) {
      throw new Error("AUTHORIZATION_DENIED");
    }
    return access;
  }),
}));

vi.mock("@/modules/categories/service", () => ({
  archiveCategory: mocks.category.archive,
  CategoryConflictError: class CategoryConflictError extends Error {},
  CategoryNotFoundError: class CategoryNotFoundError extends Error {},
  createCategory: mocks.category.create,
  reorderCategory: mocks.category.reorder,
  restoreCategory: mocks.category.restore,
  updateCategory: mocks.category.update,
}));

vi.mock("@/modules/master-data/service", () => ({
  archiveMasterData: mocks.masterData.archive,
  createMasterData: mocks.masterData.create,
  MasterDataConflictError: class MasterDataConflictError extends Error {
    fieldErrors = {};
  },
  MasterDataNotFoundError: class MasterDataNotFoundError extends Error {},
  reorderMasterData: mocks.masterData.reorder,
  restoreMasterData: mocks.masterData.restore,
  updateMasterData: mocks.masterData.update,
}));

vi.mock("@/modules/products/service", () => ({
  archiveProduct: mocks.product.archive,
  createProduct: mocks.product.create,
  ProductConflictError: class ProductConflictError extends Error {},
  ProductNotFoundError: class ProductNotFoundError extends Error {},
  restoreProduct: mocks.product.restore,
  updateProduct: mocks.product.update,
  updateVariantMedia: mocks.product.updateVariantMedia,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
}));

import {
  archiveCategoryAction,
  createCategoryAction,
  reorderCategoryAction,
  restoreCategoryAction,
  updateCategoryAction,
} from "@/modules/categories/actions";
import {
  archiveMasterDataAction,
  createMasterDataAction,
  reorderMasterDataAction,
  restoreMasterDataAction,
  updateMasterDataAction,
} from "@/modules/master-data/actions";
import { MASTER_DATA_KINDS } from "@/modules/master-data/definitions";
import {
  archiveProductAction,
  createProductAction,
  restoreProductAction,
  updateProductAction,
  updateVariantMediaAction,
} from "@/modules/products/actions";
import { ROLE_KEYS, roleDefinitions } from "@/modules/auth/permissions";
import { POST as archiveCategoryRoute } from "@/app/admin/categories/[id]/archive/route";
import { POST as reorderCategoryRoute } from "@/app/admin/categories/[id]/reorder/route";
import { POST as restoreCategoryRoute } from "@/app/admin/categories/[id]/restore/route";

function setRole(roleKey: string) {
  const definition = roleDefinitions.find((role) => role.key === roleKey);
  if (!definition) throw new Error(`Unknown test role: ${roleKey}`);

  mocks.access = {
    sessionId: "catalog-test-session",
    user: {
      id: "catalog-test-user",
      name: "Catalog Test User",
      email: "catalog-test@crafty.demo",
      emailVerified: true,
      status: "ACTIVE",
      roles: [roleKey],
      permissions: [...definition.permissions],
    },
  };
}

function request(path: string) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { origin: "http://localhost:3000" },
  });
}

function catalogMutations() {
  const form = new FormData();
  const previousState = { status: "idle" as const };
  const mutations: Array<() => Promise<unknown>> = [
    () => createCategoryAction(previousState, form),
    () => updateCategoryAction("category-id", previousState, form),
    () => archiveCategoryAction("category-id"),
    () => restoreCategoryAction("category-id"),
    () => reorderCategoryAction("category-id", "up"),
    () => createProductAction(previousState, form),
    () => updateProductAction("product-id", previousState, form),
    () => archiveProductAction("product-id"),
    () => restoreProductAction("product-id"),
    () => updateVariantMediaAction("variant-id", previousState, form),
  ];

  for (const kind of MASTER_DATA_KINDS) {
    mutations.push(
      () => createMasterDataAction(kind, previousState, form),
      () => updateMasterDataAction(kind, "record-id", previousState, form),
      () => archiveMasterDataAction(kind, "record-id"),
      () => restoreMasterDataAction(kind, "record-id"),
      () => reorderMasterDataAction(kind, "record-id", "up"),
    );
  }

  return mutations;
}

function routeMutations() {
  return [
    () =>
      archiveCategoryRoute(request("/admin/categories/category-id/archive"), {
        params: Promise.resolve({ id: "category-id" }),
      }),
    () =>
      restoreCategoryRoute(request("/admin/categories/category-id/restore"), {
        params: Promise.resolve({ id: "category-id" }),
      }),
    () =>
      reorderCategoryRoute(request("/admin/categories/category-id/reorder?direction=up"), {
        params: Promise.resolve({ id: "category-id" }),
      }),
  ];
}

function expectNoCatalogWrites() {
  for (const service of [
    ...Object.values(mocks.category),
    ...Object.values(mocks.masterData),
    ...Object.values(mocks.product),
  ]) {
    expect(service).not.toHaveBeenCalled();
  }
}

describe("catalog mutation authorization", () => {
  beforeEach(() => {
    mocks.access = null;
    for (const service of [
      ...Object.values(mocks.category),
      ...Object.values(mocks.masterData),
      ...Object.values(mocks.product),
    ]) {
      service.mockReset();
    }
  });

  it.each([ROLE_KEYS.inventoryManager, ROLE_KEYS.customer])(
    "%s cannot mutate categories, master data, products, or variants",
    async (roleKey) => {
      setRole(roleKey);

      for (const mutation of catalogMutations()) {
        await expect(mutation()).rejects.toThrow("AUTHORIZATION_DENIED");
      }

      for (const mutation of routeMutations()) {
        await expect(mutation()).rejects.toThrow("AUTHORIZATION_DENIED");
      }

      expectNoCatalogWrites();
    },
  );

  it.each([ROLE_KEYS.admin, ROLE_KEYS.contentManager])(
    "%s can pass catalog mutation checks",
    async (roleKey) => {
      setRole(roleKey);

      await expect(archiveCategoryAction("category-id")).rejects.toThrow(
        "REDIRECT:/admin/categories?operation=archived",
      );
      expect(mocks.category.archive).toHaveBeenCalledOnce();

      for (const kind of MASTER_DATA_KINDS) {
        await expect(archiveMasterDataAction(kind, "record-id")).rejects.toThrow(
          `REDIRECT:${
            (
              {
                collection: "/admin/collections",
                brand: "/admin/brands",
                material: "/admin/materials",
                color: "/admin/colors",
                tag: "/admin/tags",
                label: "/admin/labels",
              } as const
            )[kind]
          }?operation=archived`,
        );
      }
      expect(mocks.masterData.archive).toHaveBeenCalledTimes(MASTER_DATA_KINDS.length);

      await expect(archiveProductAction("product-id")).rejects.toThrow(
        "REDIRECT:/admin/products?operation=archived",
      );
      expect(mocks.product.archive).toHaveBeenCalledOnce();

      const response = await archiveCategoryRoute(
        request("/admin/categories/category-id/archive"),
        { params: Promise.resolve({ id: "category-id" }) },
      );
      expect(response.status).toBe(200);
      expect(mocks.category.archive).toHaveBeenCalledTimes(2);
    },
  );
});
