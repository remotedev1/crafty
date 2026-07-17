import assert from "node:assert/strict";
import test from "node:test";

import { isSameOriginMutation } from "../src/lib/request-security";
import {
  MAX_WISHLIST_ITEMS,
  normalizeWishlistProductIds,
  parseStoredWishlist,
  serializeWishlist,
} from "../src/modules/wishlist/storage";

test("normalizes, trims, and deduplicates guest wishlist product IDs", () => {
  assert.deepEqual(normalizeWishlistProductIds([" product-1 ", "product-1", "product-2", 4]), [
    "product-1",
    "product-2",
  ]);
});

test("excludes demo and malformed wishlist identifiers", () => {
  assert.deepEqual(normalizeWishlistProductIds(["demo-ring", "", "x".repeat(65), "real-id"]), [
    "real-id",
  ]);
});

test("caps guest wishlists to the production safety limit", () => {
  const ids = Array.from({ length: MAX_WISHLIST_ITEMS + 25 }, (_, index) => `product-${index}`);
  assert.equal(normalizeWishlistProductIds(ids).length, MAX_WISHLIST_ITEMS);
});

test("stored wishlist parsing survives invalid browser data", () => {
  assert.deepEqual(parseStoredWishlist("not-json"), []);
  assert.deepEqual(parseStoredWishlist(serializeWishlist(["a", "b", "a"])), ["a", "b"]);
});

test("same-origin guard accepts normal browser mutations and rejects cross-site requests", () => {
  assert.equal(
    isSameOriginMutation(
      new Request("https://crafty.example/api/wishlist", {
        method: "POST",
        headers: {
          origin: "https://crafty.example",
          host: "crafty.example",
          "sec-fetch-site": "same-origin",
        },
      }),
    ),
    true,
  );
  assert.equal(
    isSameOriginMutation(
      new Request("https://crafty.example/api/wishlist", {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          host: "crafty.example",
          "sec-fetch-site": "cross-site",
        },
      }),
    ),
    false,
  );
});
