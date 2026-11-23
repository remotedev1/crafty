import { describe, expect, it } from "vitest";
import { adjustPriceByPercent } from "@/modules/products/pricing";

describe("product pricing", () => {
  it("increases a price by a positive percentage", () => {
    expect(adjustPriceByPercent(10_000, 10)).toBe(11_000);
  });

  it("decreases a price by a negative percentage", () => {
    expect(adjustPriceByPercent(10_000, -10)).toBe(9_000);
  });

  it("returns the original price for a zero percent adjustment", () => {
    expect(adjustPriceByPercent(10_000, 0)).toBe(10_000);
  });

  it("supports a 100 percent increase", () => {
    expect(adjustPriceByPercent(10_000, 100)).toBe(20_000);
  });

  it("floors the result at zero for discounts greater than 100 percent", () => {
    expect(adjustPriceByPercent(10_000, -150)).toBe(0);
  });

  it("returns zero when the original price is zero", () => {
    expect(adjustPriceByPercent(0, 25)).toBe(0);
  });

  it("rounds fractional paise to the nearest integer", () => {
    expect(adjustPriceByPercent(101, 10)).toBe(111);
    expect(adjustPriceByPercent(105, 10)).toBe(116);
  });

  it("supports fractional percentage adjustments", () => {
    expect(adjustPriceByPercent(10_000, 2.5)).toBe(10_250);
  });

  it("rejects a negative price", () => {
    expect(() => adjustPriceByPercent(-1, 10)).toThrow(
      "Price must be a non-negative safe integer amount in paise.",
    );
  });

  it("rejects non-integer paise values", () => {
    expect(() => adjustPriceByPercent(100.5, 10)).toThrow(
      "Price must be a non-negative safe integer amount in paise.",
    );
  });

  it("rejects unsafe integer prices", () => {
    expect(() => adjustPriceByPercent(Number.MAX_SAFE_INTEGER + 1, 10)).toThrow(
      "Price must be a non-negative safe integer amount in paise.",
    );
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects non-finite percentage %s",
    (percentage) => {
      expect(() => adjustPriceByPercent(10_000, percentage)).toThrow(
        "Percentage adjustment must be finite.",
      );
    },
  );

  it("rejects an adjustment whose result exceeds safe integer limits", () => {
    expect(() => adjustPriceByPercent(Number.MAX_SAFE_INTEGER, 100)).toThrow(
      "Adjusted price must remain within safe integer limits.",
    );
  });
});
