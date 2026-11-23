import { describe, expect, it } from "vitest";
import {
  operationListingUrl,
  operationReturnHref,
  operationPageValue,
  operationSearchValue,
} from "@/modules/admin/operations/query";

describe("operations listing query helpers", () => {
  it("trims and bounds search terms", () => {
    expect(operationSearchValue("  hello  ")).toBe("hello");
    expect(operationSearchValue("a".repeat(200)).length).toBe(120);
    expect(operationSearchValue(["wrong", "shape"])).toBe("");
    expect(operationSearchValue(undefined)).toBe("");
  });
  it("rejects invalid or abusive page values", () => {
    for (const bad of [undefined, "0", "-1", "2.5", "1e5", "NaN", "100001", "999999999999999999", ["2"]]) {
      expect(operationPageValue(bad)).toBe(1);
    }
    expect(operationPageValue("18")).toBe(18);
    expect(operationPageValue("100000")).toBe(100000);
  });
  it("preserves active filters when paging and removes ALL values", () => {
    const url = operationListingUrl("/admin/reviews", { q: "emerald ring", status: "PENDING", rating: "ALL", verified: "YES" }, 3);
    expect(url).toBe("/admin/reviews?q=emerald+ring&status=PENDING&verified=YES&page=3");
    expect(operationListingUrl("/admin/orders", { status: "ALL" }, 1)).toBe("/admin/orders");
  });
  it("returns to the exact filtered list, never an arbitrary destination", () => {
    const expected = "/admin/orders?q=gift+ring&status=CONFIRMED&payment=COMPLETED&page=3";
    expect(operationReturnHref(expected, "/admin/orders")).toBe(expected);
    expect(operationReturnHref("/admin/sales?q=x", "/admin/orders")).toBe("/admin/orders");
    expect(operationReturnHref("//example.com", "/admin/orders")).toBe("/admin/orders");
    expect(operationReturnHref("/admin/orders?redirect=https%3A%2F%2Fevil.example", "/admin/orders")).toBe("/admin/orders");
    expect(operationReturnHref("/admin/orders?page=100001", "/admin/orders")).toBe("/admin/orders");
  });
  it("rejects external or path-traversal targets", () => {
    for (const path of ["https://example.com", "//evil.example/admin", "/admin/../settings", "/admin/%2e%2e", "/admin/orders?q=1", "/admin//orders"]) {
      expect(() => operationListingUrl(path, { q: "test" }, 1)).toThrow();
    }
  });
});
