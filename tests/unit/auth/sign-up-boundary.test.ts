import { describe, expect, it } from "vitest";

import {
  normalizeAuthEmail,
  normalizeDisplayName,
  validateSignUpInput,
} from "@/modules/auth/policy";
import { getPublicSignUpError } from "@/modules/auth/sign-up-errors";

describe("Crafty sign-up boundary", () => {
  it("normalizes customer identity fields before registration", () => {
    expect(normalizeDisplayName("  Tharun   Kane  ")).toBe("Tharun Kane");
    expect(normalizeAuthEmail("  TEST@Example.COM ")).toBe("test@example.com");
  });

  it("rejects invalid display names before calling Better Auth", () => {
    expect(
      validateSignUpInput({
        name: " ",
        email: "customer@example.com",
        password: "CraftySecure123!",
        confirmPassword: "CraftySecure123!",
      }),
    ).toBe("Use between 2 and 100 characters for your name.");
  });

  it("rejects malformed email addresses at the client boundary", () => {
    expect(
      validateSignUpInput({
        name: "Crafty Customer",
        email: "not-an-email",
        password: "CraftySecure123!",
        confirmPassword: "CraftySecure123!",
      }),
    ).toBe("Enter a valid email address.");
  });

  it("enforces the Crafty password limits", () => {
    expect(
      validateSignUpInput({
        name: "Crafty Customer",
        email: "customer@example.com",
        password: "short",
        confirmPassword: "short",
      }),
    ).toBe("Use between 12 and 128 characters.");
  });

  it("rejects mismatched password confirmation", () => {
    expect(
      validateSignUpInput({
        name: "Crafty Customer",
        email: "customer@example.com",
        password: "CraftySecure123!",
        confirmPassword: "CraftyDifferent123!",
      }),
    ).toBe("The passwords do not match.");
  });

  it("accepts a normalized valid registration payload", () => {
    expect(
      validateSignUpInput({
        name: "Crafty Customer",
        email: "customer@example.com",
        password: "CraftySecure123!",
        confirmPassword: "CraftySecure123!",
      }),
    ).toBeNull();
  });

  it("does not expose provider account-existence errors", () => {
    expect(getPublicSignUpError({ code: "USER_ALREADY_EXISTS", status: 422 })).toBe(
      "Unable to create an account with those details.",
    );
  });

  it("communicates registration throttling without exposing account state", () => {
    expect(getPublicSignUpError({ status: 429 })).toBe(
      "Too many account creation attempts. Try again shortly.",
    );
  });
});
