import { describe, expect, it } from "vitest";
import { planVariantCombinations } from "@/modules/products/variant-combinations";

const colors = [{ id: "black", name: "Black" }, { id: "white", name: "White" }];

describe("variant combination planner", () => {
  it("generates size/colour combinations with predictable unique SKUs", () => {
    const output = planVariantCombinations({ baseSku: "JEWEL", sizes: ["Small", "Medium"], colors, existing: [] });
    expect(output).toHaveLength(4);
    expect(output.map((item) => item.sku)).toEqual([
      "JEWEL-BLACK-SMALL", "JEWEL-WHITE-SMALL", "JEWEL-BLACK-MEDIUM", "JEWEL-WHITE-MEDIUM",
    ]);
  });

  it("skips unchanged attribute combinations without touching their IDs", () => {
    const output = planVariantCombinations({ baseSku: "J", sizes: ["Small", "Medium"], colors: colors.slice(0, 1), existing: [
      { size: "small", colorId: "black", sku: "J-BLACK-SMALL" },
    ] });
    expect(output).toEqual([{ size: "Medium", colorId: "black", colorName: "Black", sku: "J-BLACK-MEDIUM" }]);
  });

  it("avoids duplicate size values and SKU collisions", () => {
    const output = planVariantCombinations({ baseSku: "J", sizes: ["M", "m", "L"], colors: [], existing: [
      { size: "", colorId: "", sku: "J-M" },
    ] });
    expect(output.map((item) => item.sku)).toEqual(["J-M-2", "J-L"]);
  });

  it("limits generated combinations", () => {
    const output = planVariantCombinations({ baseSku: "J", sizes: ["S", "M", "L"], colors, existing: [], limit: 2 });
    expect(output).toHaveLength(2);
  });

  it("requires a size and does not generate variants for empty input", () => {
    expect(planVariantCombinations({ baseSku: "J", sizes: [], colors, existing: [] })).toEqual([]);
  });
});
