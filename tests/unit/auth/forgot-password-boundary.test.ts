import { describe, expect, it } from "vitest";

import {
  FORGOT_PASSWORD_SUCCESS_MESSAGE,
  getPublicForgotPasswordResult,
} from "@/modules/auth/forgot-password-errors";
import { normalizeAuthEmail, validatePasswordResetRequest } from "@/modules/auth/policy";

describe("Crafty forgot-password boundary", () => {
  it("normalizes email before requesting a password reset", () => {
    expect(normalizeAuthEmail("  CUSTOMER@Example.COM ")).toBe("customer@example.com");
  });

  it("rejects malformed email addresses before calling Better Auth", () => {
    expect(validatePasswordResetRequest("not-an-email")).toBe("Enter a valid email address.");
    expect(validatePasswordResetRequest("customer@example.com")).toBeNull();
  });

  it("returns the same confirmation for success and account-discovery failures", () => {
    expect(getPublicForgotPasswordResult()).toEqual({
      tone: "success",
      message: FORGOT_PASSWORD_SUCCESS_MESSAGE,
    });
    expect(getPublicForgotPasswordResult({ code: "USER_NOT_FOUND", status: 404 })).toEqual({
      tone: "success",
      message: FORGOT_PASSWORD_SUCCESS_MESSAGE,
    });
    expect(getPublicForgotPasswordResult({ code: "ACCOUNT_NOT_FOUND", status: 422 })).toEqual({
      tone: "success",
      message: FORGOT_PASSWORD_SUCCESS_MESSAGE,
    });
  });

  it("communicates password-reset throttling without revealing account state", () => {
    expect(getPublicForgotPasswordResult({ status: 429 })).toEqual({
      tone: "error",
      message: "Too many password reset attempts. Try again shortly.",
    });
  });

  it("uses a stable generic message for unexpected provider failures", () => {
    expect(getPublicForgotPasswordResult({ status: 503 })).toEqual({
      tone: "error",
      message: "Unable to process password reset right now. Try again shortly.",
    });
  });
});
