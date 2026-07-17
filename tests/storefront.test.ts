import assert from "node:assert/strict";
import test from "node:test";

import {
  formatPriceRange,
  formatStorefrontPrice,
  parseRupeesToPaise,
} from "../src/modules/storefront/format";
import { storefrontImageUrl } from "../src/modules/storefront/images";
import {
  buildStorefrontQueryString,
  parseStorefrontProductQuery,
} from "../src/modules/storefront/query";

test("formats Indian rupee prices stored in paise", () => {
  assert.equal(formatStorefrontPrice(189900), "₹1,899");
  assert.equal(formatPriceRange(189900, 249900), "₹1,899 – ₹2,499");
});

test("parses rupee filter input into integer paise", () => {
  assert.equal(parseRupeesToPaise("1299.50"), 129950);
  assert.equal(parseRupeesToPaise("-2"), undefined);
  assert.equal(parseRupeesToPaise("abc"), undefined);
});

test("adds ImageKit CDN transformations without changing local assets", () => {
  assert.equal(storefrontImageUrl("/storefront/demo.svg", { width: 900 }), "/storefront/demo.svg");
  assert.equal(
    storefrontImageUrl("https://ik.imagekit.io/demo/piece.jpg", { width: 900, quality: 80 }),
    "https://ik.imagekit.io/demo/piece.jpg?tr=w-900,q-80,f-auto,c-at_max",
  );
});

test("normalizes catalogue filters and rejects unsupported values", () => {
  const query = parseStorefrontProductQuery({
    q: " resin ",
    sort: "unsupported",
    availability: "in-stock",
    minPrice: "1000",
    page: "3",
  });
  assert.equal(query.query, "resin");
  assert.equal(query.sort, "newest");
  assert.equal(query.availability, "in-stock");
  assert.equal(query.minimumPriceInPaise, 100000);
  assert.equal(query.page, 3);
});

test("preserves active filters while changing pagination", () => {
  const value = buildStorefrontQueryString({ q: "ring", color: "gold", page: "2" }, { page: 3 });
  assert.match(value, /q=ring/);
  assert.match(value, /color=gold/);
  assert.match(value, /page=3/);
});
