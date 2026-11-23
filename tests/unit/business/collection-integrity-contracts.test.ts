import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

function source(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("collections service integrity contracts", () => {
  const service = source("src/modules/master-data/service.ts");
  const actions = source("src/modules/master-data/actions.ts");
  const listPage = source("src/app/admin/collections/page.tsx");
  const newPage = source("src/app/admin/collections/new/page.tsx");
  const editPage = source("src/app/admin/collections/[id]/edit/page.tsx");

  it("persists all collection-specific fields", () => {
    for (const token of [
      "isFeatured: input.isFeatured ?? false",
      "startsAt: input.startsAt ?? null",
      "endsAt: input.endsAt ?? null",
      "imageId",
      "imageAlt: input.imageAlt ?? null",
      "bannerId",
      "bannerAlt: input.bannerAlt ?? null",
      "seoTitle: input.seoTitle ?? null",
      "seoDescription: input.seoDescription ?? null",
    ]) {
      expect(service).toContain(token);
    }
  });

  it("upserts collection media inside the same transaction", () => {
    expect(service).toContain("tx.mediaAsset.upsert");
    expect(service).toContain('"collection"');
    expect(service).toContain("return prisma.$transaction");
  });

  it("guards duplicate slugs before create/update", () => {
    expect(service).toContain("assertSlugAvailable");
    expect(service).toContain("This URL slug is already in use.");
    expect(service).toContain('slug: "Choose a unique slug."');
  });

  it("requires optimistic versions for edits and increments the winning row", () => {
    expect(service).toContain("if (!input.version)");
    expect(service).toContain("version: input.version");
    expect(service).toMatch(/version:\s*\{\s*increment:\s*1\s*\}/s);
  });

  it("supports archive, restore, and reorder through shared service operations", () => {
    expect(service).toContain("export async function archiveMasterData");
    expect(service).toContain("export async function restoreMasterData");
    expect(service).toContain("export async function reorderMasterData");
  });

  it("writes audit history for collection mutations", () => {
    for (const action of ["CREATE", "UPDATE", "ARCHIVE", "RESTORE", "REORDER"]) {
      expect(service).toContain(`action: "${action}"`);
    }
  });

  it("keeps collection list and editor permissions separated", () => {
    expect(listPage).toContain("PERMISSIONS.collectionsRead");
    expect(newPage).toContain("PERMISSIONS.collectionsManage");
    expect(editPage).toContain("PERMISSIONS.collectionsManage");
  });

  it("actions resolve permissions from the master-data definition", () => {
    expect(actions).toContain("definition.managePermission");
    expect(actions).toContain("requirePermission");
  });
});
