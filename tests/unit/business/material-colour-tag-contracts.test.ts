import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

function source(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("materials, colours and tags implementation contracts", () => {
  const service = source("src/modules/master-data/service.ts");
  const actions = source("src/modules/master-data/actions.ts");

  it("persists each module's specialist fields", () => {
    expect(service).toContain("composition: input.composition ?? null");
    expect(service).toContain("careInstructions: input.careInstructions ?? null");
    expect(service).toContain("hexCode: input.hexCode!");
    expect(service).toContain("secondaryHexCode: input.secondaryHexCode ?? null");
    expect(service).toContain("displayColor: input.displayColor ?? null");
  });

  it("uses optimistic locking for all three shared update branches", () => {
    expect(service).toContain("if (!input.version)");
    expect(service).toMatch(/where:\s*\{\s*id,\s*version:\s*input\.version,\s*deletedAt:\s*null\s*\}/s);
    expect(service).toMatch(/version:\s*\{\s*increment:\s*1\s*\}/s);
  });

  it("supports archive, restore and reorder with audit history", () => {
    for (const name of [
      "archiveMasterData",
      "restoreMasterData",
      "reorderMasterData",
    ]) {
      expect(service).toContain(`function ${name}`);
    }

    for (const action of ["CREATE", "UPDATE", "ARCHIVE", "RESTORE", "REORDER"]) {
      expect(service).toContain(`action: "${action}"`);
    }
  });

  it("resolves mutation permissions from each module definition", () => {
    expect(actions).toContain("definition.managePermission");
    expect(actions).toContain("requirePermission");
  });

  it("wires explicit read/manage permissions in the route wrappers", () => {
    const routes = [
      ["materials", "materialsRead", "materialsManage"],
      ["colors", "colorsRead", "colorsManage"],
      ["tags", "tagsRead", "tagsManage"],
    ] as const;

    for (const [folder, read, manage] of routes) {
      expect(source(`src/app/admin/${folder}/page.tsx`)).toContain(
        `PERMISSIONS.${read}`,
      );
      expect(source(`src/app/admin/${folder}/new/page.tsx`)).toContain(
        `PERMISSIONS.${manage}`,
      );
      expect(source(`src/app/admin/${folder}/[id]/edit/page.tsx`)).toContain(
        `PERMISSIONS.${manage}`,
      );
    }
  });
});
