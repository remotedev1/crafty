import { describe, expect, it } from "vitest";
import { canRemoveVariant } from "@/modules/products/variant-removal-policy";

const empty = { onHand: 0, reserved: 0, saleCount: 0, onlineOrderCount: 0 };

describe("variant archive safeguards", () => {
  it("allows removing only unreferenced zero-stock variants", () => {
    expect(canRemoveVariant(empty)).toBe(true);
  });
  it.each([
    { onHand: 1 }, { reserved: 1 }, { saleCount: 1 }, { onlineOrderCount: 1 },
    { onHand: -1 },
  ])("blocks a variant with dependencies: %j", (override) => {
    expect(canRemoveVariant({ ...empty, ...override })).toBe(false);
  });
});
