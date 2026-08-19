import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (relative: string) => fs.readFileSync(path.join(process.cwd(), relative), "utf8");

describe("remaining hardening contracts", () => {
  it("persists authoritative ImageKit metadata instead of client-round-tripped values", () => {
    const mediaRoute = read("src/app/api/admin/media/route.ts");
    const enquiryRepo = read("src/modules/enquiries/repository.ts");
    const reviewRepo = read("src/modules/reviews/repository.ts");
    expect(mediaRoute).toContain("getAuthoritativeImageKitAsset(fileId)");
    expect(enquiryRepo).toContain('requiredTag: "enquiry"');
    expect(reviewRepo).toContain('requiredTag: "review"');
  });

  it("allowlists client error metadata rather than persisting arbitrary payload metadata", () => {
    const route = read("src/app/api/errors/capture/route.ts");
    expect(route).toContain("safeClientMetadata(body.metadata)");
    expect(route).toContain('const filename = bounded(input.filename, 500)');
  });

  it("routes reservation cron configuration through typed environment validation", () => {
    const env = read("src/config/env.ts");
    const route = read("src/app/api/commerce/expire-reservations/route.ts");
    expect(env).toContain("commerceCronSecret?: string");
    expect(env).toContain("COMMERCE_CRON_SECRET is required in production");
    expect(route).toContain("getServerEnvironment().commerceCronSecret");
  });
});
