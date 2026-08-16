import { describe, expect, it } from "vitest";

import {
  getPublicVerificationResendResult,
  maskVerificationEmail,
  normalizeVerificationEmail,
  validateVerificationEmail,
  VERIFICATION_RESEND_SUCCESS_MESSAGE,
} from "@/modules/auth/email-verification";
import { EMAIL_VERIFICATION_SECURITY } from "@/modules/auth/policy";

describe("email verification boundary", () => {
  it("keeps verification links limited to 24 hours", () => {
    expect(EMAIL_VERIFICATION_SECURITY.expiresIn).toBe(60 * 60 * 24);
  });

  it("does not automatically sign the user in after verification", () => {
    expect(EMAIL_VERIFICATION_SECURITY.autoSignInAfterVerification).toBe(false);
  });

  it("normalizes verification email addresses", () => {
    expect(normalizeVerificationEmail("  Person@Example.COM ")).toBe("person@example.com");
  });

  it("rejects malformed email addresses", () => {
    expect(validateVerificationEmail("not-an-email")).toBe("Enter a valid email address.");
  });

  it("masks valid email addresses for page copy", () => {
    expect(maskVerificationEmail("person@example.com")).toBe("p***@example.com");
    expect(maskVerificationEmail("invalid")).toBeNull();
  });

  it("uses the same public response for success and account-discovery errors", () => {
    expect(getPublicVerificationResendResult(null)).toEqual({
      tone: "success",
      message: VERIFICATION_RESEND_SUCCESS_MESSAGE,
    });
    expect(getPublicVerificationResendResult({ code: "USER_NOT_FOUND", status: 404 })).toEqual({
      tone: "success",
      message: VERIFICATION_RESEND_SUCCESS_MESSAGE,
    });
    expect(
      getPublicVerificationResendResult({ code: "EMAIL_ALREADY_VERIFIED", status: 409 }),
    ).toEqual({
      tone: "success",
      message: VERIFICATION_RESEND_SUCCESS_MESSAGE,
    });
  });

  it("keeps throttling distinguishable", () => {
    expect(getPublicVerificationResendResult({ status: 429 })).toEqual({
      tone: "error",
      message: "Too many verification requests. Try again shortly.",
    });
  });

  it("uses a generic message for unexpected provider failures", () => {
    expect(getPublicVerificationResendResult({ status: 500 })).toEqual({
      tone: "error",
      message: "Unable to send a verification email right now. Try again shortly.",
    });
  });
});
