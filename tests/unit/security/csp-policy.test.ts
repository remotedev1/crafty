import { describe, expect, it } from "vitest";

import { createContentSecurityPolicy, parseCspOriginList } from "@/lib/security/csp";

describe("content security policy", () => {
  it("requires a nonce for scripts and disables script attributes", () => {
    const policy = createContentSecurityPolicy("abc123", { environment: "production" });
    expect(policy).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).toContain("script-src-attr 'none'");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it("allows the browser-side ImageKit upload endpoint", () => {
    const policy = createContentSecurityPolicy("abc123", { environment: "production" });
    expect(policy).toContain("https://upload.imagekit.io");
    expect(policy).toContain("https://api.imagekit.io");
  });

  it("adds production transport hardening without enabling it in development", () => {
    expect(createContentSecurityPolicy("n", { environment: "production" })).toContain(
      "upgrade-insecure-requests",
    );
    expect(createContentSecurityPolicy("n", { environment: "development" })).not.toContain(
      "upgrade-insecure-requests",
    );
  });

  it("accepts only origin-shaped allowlist values and rejects credentials/paths", () => {
    expect(
      parseCspOriginList(
        "https://cdn.example.com, https://cdn.example.com, https://user:pass@bad.example.com, https://bad.example.com/path",
        "production",
      ),
    ).toEqual(["https://cdn.example.com"]);
  });

  it("rejects plain HTTP origins in production but permits local HTTP in development", () => {
    expect(parseCspOriginList("http://localhost:4000", "production")).toEqual([]);
    expect(parseCspOriginList("http://localhost:4000", "development")).toEqual([
      "http://localhost:4000",
    ]);
  });
});
