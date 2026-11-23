import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

function source(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("product labels implementation contracts", () => {
  const service = source("src/modules/master-data/service.ts");
  const actions = source("src/modules/master-data/actions.ts");

  it("persists all label-specific fields", () => {
    for (const token of [
      "badgeText: input.badgeText!",
      "backgroundColor: input.backgroundColor!",
      "textColor: input.textColor!",
      "startsAt: input.startsAt ?? null",
      "endsAt: input.endsAt ?? null",
      "rules: input.rules",
    ]) {
      expect(service).toContain(token);
    }
  });

  it("protects label mutations with manage permission and audit history", () => {
    expect(actions).toContain("definition.managePermission");
    expect(actions).toContain("requirePermission");

    for (const action of ["CREATE", "UPDATE", "ARCHIVE", "RESTORE", "REORDER"]) {
      expect(service).toContain(`action: "${action}"`);
    }
  });
});

describe("batch import transaction/security contracts", () => {
  const service = source("src/modules/imports/service.ts");
  const previewRoute = source("src/app/api/admin/imports/preview/route.ts");
  const templateRoute = source("src/app/api/admin/imports/template/route.ts");
  const errorsRoute = source("src/app/api/admin/imports/[id]/errors/route.ts");
  const actions = source("src/modules/imports/actions.ts");

  it("requires same-origin protection on mutating preview upload", () => {
    expect(previewRoute).toContain("isSameOriginMutation(request)");
    expect(previewRoute).toContain("Cross-origin requests are not allowed.");
  });

  it("enforces read/manage permissions at API and action boundaries", () => {
    expect(previewRoute).toContain("PERMISSIONS.importsManage");
    expect(templateRoute).toContain("PERMISSIONS.importsRead");
    expect(errorsRoute).toContain("PERMISSIONS.importsRead");
    expect(actions).toContain("PERMISSIONS.importsManage");
  });

  it("claims a validated job exactly once before processing", () => {
    expect(service).toContain('status: "VALIDATED"');
    expect(service).toContain('status: "PROCESSING"');
    expect(service).toContain("updateMany");
    expect(service).toContain("This import is already being processed.");
  });

  it("commits products and row/job state in one serializable transaction", () => {
    expect(service).toContain("prisma.$transaction");
    expect(service).toContain("createProductInTransaction");
    expect(service).toContain('status: "IMPORTED"');
    expect(service).toContain('status: "COMPLETED"');
    expect(service).toContain("Prisma.TransactionIsolationLevel.Serializable");
  });

  it("marks failed jobs FAILED and stores a bounded safe failure message", () => {
    expect(service).toContain('status: "FAILED"');
    expect(service).toContain("failureMessage: safeFailureMessage(error)");
    expect(service).toContain("slice(0, 2_000)");
  });

  it("rejects commit when any validated product is invalid or missing", () => {
    expect(service).toContain("job.invalidProducts");
    expect(service).toContain("job.validProducts !== job.totalProducts");
    expect(service).toContain("rows.length !== job.validProducts");
  });
});
