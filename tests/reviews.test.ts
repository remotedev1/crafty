import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS, ROLE_KEYS, roleDefinitions } from "../src/modules/auth/permissions";
import {
  normalizeRating,
  parseReviewFormData,
  parseReviewImages,
  ReviewValidationError,
} from "../src/modules/reviews/validation";

test("accepts ratings from one through five only", () => {
  assert.equal(normalizeRating("1"), 1);
  assert.equal(normalizeRating(5), 5);
  assert.equal(normalizeRating(0), null);
  assert.equal(normalizeRating(5.5), null);
});

test("parses a complete review submission", () => {
  const form = new FormData();
  form.set("displayName", "Tharun K.");
  form.set("rating", "5");
  form.set("title", "Beautifully made");
  form.set("body", "The finish is excellent and the piece was comfortable for a full evening.");
  form.set("imagesJson", "[]");
  const result = parseReviewFormData("product-1", form);
  assert.equal(result.productId, "product-1");
  assert.equal(result.rating, 5);
  assert.equal(result.images.length, 0);
});

test("rejects short review bodies and missing ratings", () => {
  const form = new FormData();
  form.set("displayName", "TK");
  form.set("title", "Good");
  form.set("body", "Too short");
  assert.throws(
    () => parseReviewFormData("product-1", form),
    (error: unknown) =>
      error instanceof ReviewValidationError &&
      Boolean(error.fieldErrors.rating) &&
      Boolean(error.fieldErrors.body),
  );
});

test("normalizes secure ImageKit-style review image metadata", () => {
  const images = parseReviewImages(
    JSON.stringify([
      {
        fileId: "file-1",
        name: "photo.jpg",
        url: "https://ik.imagekit.io/demo/photo.jpg",
        filePath: "/crafty/reviews/photo.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 1200,
      },
    ]),
  );
  assert.equal(images.length, 1);
  assert.equal(images[0]?.fileId, "file-1");
});

test("rejects duplicate review image identifiers", () => {
  const image = {
    fileId: "same",
    name: "photo.jpg",
    url: "https://ik.imagekit.io/demo/photo.jpg",
    filePath: "/photo.jpg",
  };
  assert.throws(() => parseReviewImages(JSON.stringify([image, image])), ReviewValidationError);
});

test("admin and content manager receive review moderation permissions", () => {
  for (const roleKey of [ROLE_KEYS.admin, ROLE_KEYS.contentManager]) {
    const role = roleDefinitions.find((entry) => entry.key === roleKey);
    assert.ok(role);
    const permissions = new Set<string>(role.permissions);
    assert.ok(permissions.has(PERMISSIONS.reviewsRead));
    assert.ok(permissions.has(PERMISSIONS.reviewsManage));
  }
});
