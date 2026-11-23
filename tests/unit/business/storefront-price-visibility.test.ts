import { beforeEach, describe, expect, it, vi } from "vitest";
import { withoutPrices, priceSignInHref } from "@/modules/storefront/price-visibility";
import { parseStorefrontProductQuery } from "@/modules/storefront/public-query";
import { demoProducts } from "@/modules/storefront/demo";

const auth = vi.hoisted(() => ({ getCurrentAccess: vi.fn() }));
vi.mock("@/modules/auth/access", () => auth);

describe("storefront price access", () => {
  beforeEach(() => auth.getCurrentAccess.mockReset());
  it("redacts amounts without changing the original product", () => {
    const original = {
      ...demoProducts[0]!,
      minimumPriceInPaise: 98765,
      maximumPriceInPaise: 123456,
      compareAtPriceInPaise: 150000,
    };
    const guest = withoutPrices(original);
    expect(guest).toMatchObject({
      minimumPriceInPaise: 0,
      maximumPriceInPaise: 0,
      compareAtPriceInPaise: null,
      pricesVisible: false,
    });
    expect(original.minimumPriceInPaise).toBe(98765);
    expect(JSON.stringify(guest)).not.toContain("98765");
  });
  it("ignores guest price probes while retaining normal catalogue filters", async () => {
    auth.getCurrentAccess.mockResolvedValue(null);
    const query = await parseStorefrontProductQuery({
      minPrice: "100",
      maxPrice: "200",
      q: "leaf",
    });
    expect(query.minimumPriceInPaise).toBeUndefined();
    expect(query.maximumPriceInPaise).toBeUndefined();
    expect(query.query).toBe("leaf");
  });
  it("allows price filters for authenticated customers", async () => {
    auth.getCurrentAccess.mockResolvedValue({ user: { id: "customer" } });
    const query = await parseStorefrontProductQuery({ minPrice: "100", maxPrice: "200" });
    expect(query.minimumPriceInPaise).toBe(10000);
    expect(query.maximumPriceInPaise).toBe(20000);
  });
  it("returns customers to the product after signing in", () => {
    expect(priceSignInHref("/products/leaf")).toBe("/sign-in?callbackUrl=%2Fproducts%2Fleaf");
  });
});
