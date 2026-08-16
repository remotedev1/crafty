import { describe, expect, it } from "vitest";

import {
  ACCOUNT_SECURITY_LINKS,
  getSecurityStatus,
  maskSecurityEmail,
} from "@/modules/auth/account-security";

describe("account security model", () => {
  it("keeps the password and sessions destinations stable", () => {
    expect(ACCOUNT_SECURITY_LINKS.map((item) => item.href)).toEqual([
      "/forgot-password",
      "/account/security/sessions",
    ]);
  });

  it("reports active and verified state without exposing roles", () => {
    expect(
      getSecurityStatus({
        email: "customer@example.com",
        emailVerified: true,
        status: "ACTIVE",
      }),
    ).toEqual({ account: "Active", email: "Verified" });
  });

  it("reports pending verification", () => {
    expect(
      getSecurityStatus({
        email: "customer@example.com",
        emailVerified: false,
        status: "ACTIVE",
      }).email,
    ).toBe("Verification pending");
  });

  it("masks the signed-in email in security summary", () => {
    expect(maskSecurityEmail("tharun@example.com")).toBe("th****@example.com");
    expect(maskSecurityEmail("a@example.com")).toBe("a**@example.com");
  });
});
