import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { isSameOriginMutation } from "@/lib/request-security";
import { createContentSecurityPolicy, parseCspOriginList } from "@/lib/security/csp";
import { isAuthRateLimitEnabled } from "@/modules/auth/policy";

describe("production authentication and browser security configuration", () => {
  it("keeps Better Auth rate limiting enabled in production even during Playwright runs", () => {
    expect(isAuthRateLimitEnabled("production", "true")).toBe(true);
    expect(isAuthRateLimitEnabled("development", "true")).toBe(false);
    expect(isAuthRateLimitEnabled("test", undefined)).toBe(true);
  });

  it("uses the production-safe rate-limit policy in Better Auth configuration", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/lib/auth.ts"), "utf8");
    expect(source).toContain(
      "enabled: isAuthRateLimitEnabled(process.env.NODE_ENV, process.env.PLAYWRIGHT_TEST)",
    );
  });

  it("allows only valid HTTPS custom origins in production CSP configuration", () => {
    expect(
      parseCspOriginList(
        "https://cdn.example, http://insecure.example, https://cdn.example/assets, https://user:pass@bad.example",
        "production",
      ),
    ).toEqual(["https://cdn.example"]);
  });

  it("creates a restrictive production CSP with the supplied nonce", () => {
    const policy = createContentSecurityPolicy("testnonce", { environment: "production" });

    expect(policy).toContain("script-src 'self' 'nonce-testnonce' 'strict-dynamic'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("upgrade-insecure-requests");
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it("rejects browser mutations when Origin is missing or malformed", () => {
    expect(isSameOriginMutation(new Request("https://shop.example/api", { method: "POST" }))).toBe(
      false,
    );
    expect(
      isSameOriginMutation(
        new Request("https://shop.example/api", {
          method: "POST",
          headers: { origin: "not-an-origin" },
        }),
      ),
    ).toBe(false);
  });
});
