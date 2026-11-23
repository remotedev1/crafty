import { describe, expect, it } from "vitest";
import { parseEventDate, parseEventGallery, validateEventMapUrl } from "../../../src/app/admin/stall-events/validation";

describe("stall event gallery validation", () => {
  it("preserves image order and accessible descriptions", () => {
    const rows = [
      { src: "/storefront/kodagu/bracelet-hero.webp", alt: "Gold bracelet" },
      { src: "https://ik.imagekit.io/crafty/stall-events/bangles.jpg", alt: "Gold bangles" },
    ];
    expect(parseEventGallery(JSON.stringify(rows))).toEqual(rows);
  });
  it("rejects duplicate photos and excessive images", () => {
    const photo = { src: "/storefront/demo.jpg", alt: "Stall photo" };
    expect(() => parseEventGallery(JSON.stringify([photo, photo]))).toThrow(/Duplicate/);
    expect(() => parseEventGallery(JSON.stringify(Array.from({ length: 13 }, (_, i) => ({ src: `/${i}.jpg`, alt: "Photo" }))))).toThrow(/Maximum 12/);
  });
  it("blocks unsafe URLs and missing alternative text", () => {
    for (const src of ["javascript:alert(1)", "http://example.com/a.jpg", "//example.com/a.jpg", "/foo\\bar", "https://user:secret@example.com/a.jpg"]) {
      expect(() => parseEventGallery(JSON.stringify([{ src, alt: "Nice photo" }]))).toThrow();
    }
    expect(() => parseEventGallery(JSON.stringify([{ src: "/safe.jpg", alt: "" }]))).toThrow(/description/);
  });
  it("checks event time and directions restrictions", () => {
    expect(parseEventDate("2026-11-17T12:00:00.000Z")?.toISOString()).toBe("2026-11-17T12:00:00.000Z");
    expect(() => parseEventDate("invalid")).toThrow();
    expect(validateEventMapUrl("https://maps.app.goo.gl/example")).toBe("https://maps.app.goo.gl/example");
    expect(() => validateEventMapUrl("https://google.com.attacker.com/a")).toThrow();
  });
});
