import { describe, expect, it } from "vitest";

import {
  ACCOUNT_DESTINATIONS,
  canAccessAdmin,
  getAccountFirstName,
  getAccountInitials,
  getEmailVerificationLabel,
} from "@/modules/auth/account-overview";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";

describe("account overview boundary", () => {
  it("preserves the established customer destinations", () => {
    expect(ACCOUNT_DESTINATIONS.map((item) => item.href)).toEqual([
      "/account/orders",
      "/wishlist",
      "/account/requests",
      "/account/reviews",
    ]);
  });

  it("derives a friendly first name and stable initials", () => {
    expect(getAccountFirstName("  Tharun   Kane ")).toBe("Tharun");
    expect(getAccountInitials("  Tharun   Kane ")).toBe("TK");
    expect(getAccountFirstName("   ")).toBe("there");
    expect(getAccountInitials("   ")).toBe("C");
  });

  it("allows the Super Admin role to open administration", () => {
    expect(canAccessAdmin({ roles: [ROLE_KEYS.superAdmin], permissions: [] })).toBe(true);
  });

  it("allows explicit admin.access without requiring Super Admin", () => {
    expect(canAccessAdmin({ roles: ["CUSTOMER"], permissions: [PERMISSIONS.adminAccess] })).toBe(
      true,
    );
  });

  it("does not expose administration to an ordinary customer", () => {
    expect(canAccessAdmin({ roles: ["CUSTOMER"], permissions: [] })).toBe(false);
  });

  it("presents email verification state without exposing provider details", () => {
    expect(getEmailVerificationLabel(true)).toBe("Email verified");
    expect(getEmailVerificationLabel(false)).toBe("Email verification pending");
  });
});
