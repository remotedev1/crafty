import { describe, expect, it } from "vitest";
import { safeProductListReturnTo } from "@/modules/products/list-context";

describe("catalog list navigation", () => {
  it("returns the unfiltered catalog for invalid redirects", () => {
    expect(safeProductListReturnTo("https://example.com")).toBe("/admin/products");
    expect(safeProductListReturnTo("//evil.com")).toBe("/admin/products");
    expect(safeProductListReturnTo("/admin/users")).toBe("/admin/products");
    expect(safeProductListReturnTo("/admin/products?redirectTo=/admin/users")).toBe("/admin/products");
    expect(safeProductListReturnTo(undefined)).toBe("/admin/products");
  });
  it("preserves allowed search and sorting context", () => {
    const href = safeProductListReturnTo("/admin/products?q=ring&status=PUBLISHED&page=3&sort=name_asc");
    expect(href).toBe("/admin/products?q=ring&status=PUBLISHED&page=3&sort=name_asc");
  });
  it("accepts encoded characters within query values safely", () => {
    expect(safeProductListReturnTo("/admin/products?q=gold%20ring")).toBe("/admin/products?q=gold+ring");
  });
});
