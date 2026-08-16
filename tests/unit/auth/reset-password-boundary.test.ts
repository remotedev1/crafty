import { describe, expect, it } from "vitest";

import {
  AUTH_LIMITS,
  PASSWORD_RESET_SECURITY,
  validatePasswordConfirmation,
} from "@/modules/auth/policy";
import { getPublicResetPasswordError } from "@/modules/auth/reset-password-errors";

describe("reset-password security boundary", () => {
  it("keeps password reset links limited to one hour", () => {
    expect(PASSWORD_RESET_SECURITY.resetPasswordTokenExpiresIn).toBe(60 * 60);
  });

  it("revokes existing sessions after a successful password reset", () => {
    expect(PASSWORD_RESET_SECURITY.revokeSessionsOnPasswordReset).toBe(true);
  });

  it("enforces the Crafty password length policy", () => {
    expect(validatePasswordConfirmation("a".repeat(AUTH_LIMITS.passwordMin - 1), "same")).toBe(
      `Use between ${AUTH_LIMITS.passwordMin} and ${AUTH_LIMITS.passwordMax} characters.`,
    );
    expect(
      validatePasswordConfirmation(
        "a".repeat(AUTH_LIMITS.passwordMax + 1),
        "a".repeat(AUTH_LIMITS.passwordMax + 1),
      ),
    ).toBe(`Use between ${AUTH_LIMITS.passwordMin} and ${AUTH_LIMITS.passwordMax} characters.`);
  });

  it("rejects mismatched passwords", () => {
    expect(validatePasswordConfirmation("CraftySecure123!", "CraftyDifferent123!")).toBe(
      "The passwords do not match.",
    );
  });

  it("accepts a valid matching password", () => {
    expect(validatePasswordConfirmation("CraftySecure123!", "CraftySecure123!")).toBeNull();
  });

  it("maps invalid or expired reset tokens to one public message", () => {
    const expected = "This password reset link is invalid or has expired. Request a new link.";

    expect(getPublicResetPasswordError({ code: "INVALID_TOKEN", status: 400 })).toBe(expected);
    expect(getPublicResetPasswordError({ code: "TOKEN_EXPIRED", status: 400 })).toBe(expected);
    expect(getPublicResetPasswordError({ status: 404 })).toBe(expected);
    expect(getPublicResetPasswordError({ status: 410 })).toBe(expected);
  });

  it("keeps throttling distinct from invalid-token errors", () => {
    expect(getPublicResetPasswordError({ status: 429 })).toBe(
      "Too many password reset attempts. Try again shortly.",
    );
  });

  it("uses a generic response for unexpected reset failures", () => {
    expect(getPublicResetPasswordError({ status: 500 })).toBe(
      "Unable to reset the password right now. Try again shortly.",
    );
  });

  it("returns no public error for a successful provider result", () => {
    expect(getPublicResetPasswordError(null)).toBeNull();
  });
});
