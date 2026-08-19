import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("authorization catalogue bootstrap", () => {
  it("seeds default system-role permissions only for newly created roles", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/modules/auth/bootstrap.ts"), "utf8");
    expect(source).toContain("const existingRole = await prisma.role.findUnique");
    expect(source).toContain("if (!existingRole && permissions.length)");
    expect(source).not.toContain("rolePermission.deleteMany");
  });
});
