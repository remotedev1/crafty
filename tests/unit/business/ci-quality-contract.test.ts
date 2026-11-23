import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, test } from "vitest";

type PackageManifest = {
  scripts?: Record<string, string>;
};

describe("CI quality command contract", () => {
  test("defines every npm script referenced by ci:quality, including the business integration suite", () => {
    const manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as PackageManifest;

    const scripts = manifest.scripts ?? {};
    const quality = scripts["ci:quality"];

    expect(quality).toBeTruthy();
    expect(scripts["test:business"]).toBe(
      "dotenv -o -e .env.test -- node scripts/run-live-business-tests.mjs business",
    );

    const referencedScripts = [...(quality?.matchAll(/npm run ([A-Za-z0-9:_-]+)/g) ?? [])]
      .map((match) => match[1])
      .filter((script): script is string => script !== undefined);

    expect(referencedScripts.length).toBeGreaterThan(0);
    for (const script of referencedScripts) {
      expect(scripts[script], `ci:quality references missing npm script: ${script}`).toBeTruthy();
    }
  });
});
