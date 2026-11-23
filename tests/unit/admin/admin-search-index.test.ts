import { describe, expect, it } from "vitest";
import { searchAdminNavigation, type AdminSearchItem } from "@/modules/admin/components/admin-search-index";

const pages: AdminSearchItem[] = [
  { title: "Products", href: "/admin/products", group: "Catalog", icon: "products", description: "Jewellery catalogue", keywords: ["sku", "barcode"] },
  { title: "Online orders", href: "/admin/orders", group: "Operations", icon: "orders", description: "Payment and delivery", keywords: ["fulfilment", "shipping"] },
  { title: "Inventory", href: "/admin/inventory", group: "Operations", icon: "inventory", description: "Stock alerts", keywords: ["low stock"] },
];

describe("admin search", () => {
  it("shows all permission-filtered destinations when query is empty", () => {
    expect(searchAdminNavigation(pages, "")).toHaveLength(3);
  });
  it("finds pages by aliases and terms", () => {
    expect(searchAdminNavigation(pages, "barcode").map((item) => item.href)).toEqual(["/admin/products"]);
    expect(searchAdminNavigation(pages, "shipping").map((item) => item.href)).toEqual(["/admin/orders"]);
  });
  it("ranks title matches before secondary descriptions", () => {
    expect(searchAdminNavigation(pages, "inventory")[0]?.title).toBe("Inventory");
  });
  it("requires all terms and does not invent results", () => {
    expect(searchAdminNavigation(pages, "payments necklace")).toEqual([]);
  });
});
