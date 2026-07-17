import assert from "node:assert/strict";
import test from "node:test";

import { isSameOriginMutation } from "../src/lib/request-security";

test("accepts a same-origin browser mutation", () => {
  const request = new Request("https://crafty.example/api/admin/products/bulk", {
    method: "POST",
    headers: {
      host: "crafty.example",
      origin: "https://crafty.example",
      "sec-fetch-site": "same-origin",
    },
  });
  assert.equal(isSameOriginMutation(request), true);
});

test("accepts a same-origin request behind a forwarded host", () => {
  const request = new Request("http://127.0.0.1/api/admin/imports/preview", {
    method: "POST",
    headers: {
      host: "127.0.0.1",
      origin: "https://catalog.example",
      "x-forwarded-host": "catalog.example",
      "sec-fetch-site": "same-origin",
    },
  });
  assert.equal(isSameOriginMutation(request), true);
});

test("rejects cross-origin and origin-less mutations", () => {
  const crossOrigin = new Request("https://crafty.example/api/admin/products/bulk", {
    method: "POST",
    headers: {
      host: "crafty.example",
      origin: "https://attacker.example",
      "sec-fetch-site": "cross-site",
    },
  });
  assert.equal(isSameOriginMutation(crossOrigin), false);

  const originless = new Request("https://crafty.example/api/admin/products/bulk", {
    method: "POST",
    headers: { host: "crafty.example" },
  });
  assert.equal(isSameOriginMutation(originless), false);
});
