import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function expectOptimisticVersioning(code: string) {
  expect(code).toMatch(/version/);
  expect(code).toMatch(/increment|"version"\s*=\s*"version"\s*\+\s*1/);
}

function expectAudit(code: string) {
  expect(code).toMatch(/auditLog|audit_log/i);
}

describe("product service integrity", () => {
  const code = source("src/modules/products/service.ts");
  it("checks taxonomy references before product mutation", () => {
    for (const relation of ["category", "collection", "material", "color", "tag", "productLabel"]) {
      expect(code).toContain(`tx.${relation}.count`);
    }
  });
  it("protects duplicate slug/SKU/barcode conflicts", () => {
    expect(code).toMatch(/unique product slug/i);
    expect(code).toMatch(/unique base SKU/i);
    expect(code).toMatch(/variant SKUs.*barcodes|SKUs.*barcodes/i);
  });
  it("uses optimistic versioning, archive/restore semantics and audit records", () => {
    expectOptimisticVersioning(code);
    expect(code).toContain('status: "ARCHIVED"');
    expect(code).toMatch(/restoreProduct/);
    expectAudit(code);
  });
});

describe("category service integrity", () => {
  const code = source("src/modules/categories/service.ts");
  it("protects category-tree moves and duplicate paths", () => {
    expect(code).toMatch(/duplicate URL path/i);
    expect(code).toMatch(/parent|branch/i);
  });
  it("archives/restores a category branch as a batch", () => {
    expect(code).toContain("archiveBatchId");
    expect(code).toMatch(/Restore the branch root/i);
    expectOptimisticVersioning(code);
    expectAudit(code);
  });
  it("audits category reordering", () => {
    expect(code).toMatch(/reorderCategory/);
    expectAudit(code);
  });
});

describe("master-data service integrity", () => {
  const code = source("src/modules/master-data/service.ts");
  it("supports create/update/archive/restore/reorder across collections/materials/colors/tags/labels", () => {
    for (const operation of [
      "createMasterData",
      "updateMasterData",
      "archiveMasterData",
      "restoreMasterData",
      "reorderMasterData",
    ]) {
      expect(code).toContain(operation);
    }
  });
  it("uses optimistic versioning and audit history", () => {
    expectOptimisticVersioning(code);
    expectAudit(code);
  });
});

describe("inventory, sales and commerce transaction integrity", () => {
  const inventory = source("src/modules/inventory/service.ts");
  const sales = source("src/modules/sales/service.ts");
  const commerce = source("src/modules/commerce/service.ts");

  it("uses canonical serializable transactions and row locks for stock mutations", () => {
    const transactionHelper = source("src/lib/serializable-transaction.ts");

    expect(transactionHelper).toContain("TransactionIsolationLevel.Serializable");

    expect(inventory).toContain("runSerializableTransaction");
    expect(sales).toContain("runSerializableTransaction");
    expect(commerce).toContain("runSerializableTransaction");

    expect(inventory).toContain("FOR UPDATE");
    expect(sales).toContain("FOR UPDATE");
    expect(commerce).toContain("FOR UPDATE");
  });
  it("maintains explicit stock reservation consume/release side effects", () => {
    expect(commerce).toContain("CONSUME");
    expect(commerce).toContain("RELEASE");
    expect(commerce).toContain("online-order-consume:");
    expect(sales).toContain("SALE_OUT");
    expect(sales).toContain("SALE_RETURN_IN");
  });
});

describe("reviews and enquiries integrity", () => {
  const reviews = source("src/modules/reviews/repository.ts");
  const enquiries = source("src/modules/enquiries/repository.ts");

  it("moderates reviews under serializable versioned transactions", () => {
    expect(reviews).toContain("TransactionIsolationLevel.Serializable");
    expect(reviews).toMatch(/"version"\s*=\s*"version"\s*\+\s*1/);
    expect(reviews).toMatch(/APPROVED/);
    expect(reviews).toMatch(/REJECTED/);
    expect(reviews).toMatch(/HIDDEN/);
    expectAudit(reviews);
  });

  it("locks enquiries, checks version and records state changes", () => {
    expect(enquiries).toContain("FOR UPDATE");
    expect(enquiries).toContain("TransactionIsolationLevel.Serializable");
    expect(enquiries).toMatch(/current\.version !== input\.version/);
    expect(enquiries).toContain("STATUS_CHANGED");
    expectAudit(enquiries);
  });
});

describe("settings, SEO and wishlist integrity", () => {
  const settings = source("src/modules/settings/repository.ts");
  const seo = source("src/modules/seo/repository.ts");
  const wishlist = source("src/modules/wishlist/repository.ts");

  it("uses atomic optimistic version checks for settings updates", () => {
    expect(settings).toContain('ON CONFLICT ("id") DO UPDATE');

    expect(settings).toContain('WHERE "business_settings"."version" = ${input.version}');

    expect(settings).toContain('"version" = "business_settings"."version" + 1');

    expect(settings).toContain('WHERE "maintenance_settings"."version" = ${input.version}');

    expect(settings).toContain('"version" = "maintenance_settings"."version" + 1');

    expect(settings).toContain('WHERE "notification_settings"."version" = ${input.version}');

    expect(settings).toContain('"version" = "notification_settings"."version" + 1');
  });

  it("uses optimistic versioning for SEO settings and redirects", () => {
    expect(seo).toMatch(/"version" = "seo_site_settings"\."version" \+ 1/);
    expect(seo).toMatch(/"version" = "version" \+ 1/);
  });

  it("uses a transaction when merging guest wishlist data", () => {
    expect(wishlist).toContain("prisma.$transaction");
  });
});

describe("imports integrity", () => {
  const code = source("src/modules/imports/service.ts");
  it("routes import creation through product creation business logic", () => {
    expect(code).toMatch(/createProductInTransaction|createProduct/);
  });
  it("tracks import status and errors rather than silently dropping failures", () => {
    expect(code).toMatch(/FAILED|COMPLETED/);
    expect(code).toMatch(/error/i);
  });
});
