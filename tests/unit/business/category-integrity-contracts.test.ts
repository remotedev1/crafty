import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const read = (relative: string) =>
  fs.readFileSync(path.join(process.cwd(), relative), "utf8");

describe("category hierarchy integrity contracts", () => {
  const service = read("src/modules/categories/service.ts");
  const repository = read("src/modules/categories/repository.ts");
  const actions = read("src/modules/categories/actions.ts");

  it("uses serializable protection for hierarchy moves", () => {
    expect(service).toContain("runSerializableTransaction");
    expect(service).toContain('operationName: "category-hierarchy-update"');
  });

  it("row-locks the category and descendants before a hierarchy move", () => {
    expect(service).toMatch(/FROM "category"[\s\S]*FOR UPDATE/);
    expect(service).toMatch(/"path" LIKE[\s\S]*FOR UPDATE/);
  });

  it("prevents moving a category inside its own subtree", () => {
    expect(service).toContain("A category cannot be moved inside its own subtree.");
  });

  it("uses optimistic versions during category updates", () => {
    expect(service).toContain("input.version");
    expect(service).toContain("version: { increment: 1 }");
    expect(service).toContain("The category was updated by another session.");
  });

  it("protects canonical category URL paths from duplicates", () => {
    expect(service).toContain("assertPathAvailable");
    expect(service).toContain("A category already uses this URL path.");
    expect(service).toContain("Moving this branch would create a duplicate URL path.");
  });

  it("archives a complete category subtree rather than only the root", () => {
    expect(service).toContain('path: { startsWith: `${category.path}/` }');
    expect(service).toContain("archiveBatchId: id");
    expect(service).toContain('status: "ARCHIVED"');
  });

  it("records the pre-archive status so branch restoration can restore semantics", () => {
    expect(service).toContain("statusBeforeArchive: node.status");
  });

  it("does not expose archived categories as normal parent options", () => {
    expect(repository).toContain('status: { not: "ARCHIVED" }');
    expect(repository).toContain("deletedAt: null");
  });

  it("excludes the edited category subtree from parent choices", () => {
    expect(repository).toContain("startsWith: `${excludePath}/`");
  });

  it("writes category audit records for mutation workflows", () => {
    expect(service).toContain("auditLog.create");
    expect(service).toContain('entity: "category"');
    expect(service).toContain('action: "CREATE"');
    expect(service).toContain('action: "UPDATE"');
    expect(service).toContain('action: "ARCHIVE"');
    expect(service).toContain('action: "RESTORE"');
  });

  it("keeps permission checks on category mutations", () => {
    expect(actions).toMatch(/requirePermission/);
    expect(actions).toMatch(/categoriesManage/);
  });
});
