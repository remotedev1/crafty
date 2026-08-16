import { describe, expect, it } from "vitest";

import { getPostSignInRedirect } from "@/modules/auth/redirects";
import { getPublicSignInError } from "@/modules/auth/sign-in-errors";

describe("Crafty sign-in boundary", () => {
  it("preserves safe same-origin callback paths", () => {
    expect(getPostSignInRedirect("/admin/products?status=ACTIVE")).toBe(
      "/admin/products?status=ACTIVE",
    );
  });

  it("rejects absolute and protocol-relative callback URLs", () => {
    expect(getPostSignInRedirect("https://example.org/steal-session")).toBe("/account");
    expect(getPostSignInRedirect("//example.org/steal-session")).toBe("/account");
  });

  it("does not redirect authenticated users back into auth entry pages", () => {
    expect(getPostSignInRedirect("/sign-in")).toBe("/account");
    expect(getPostSignInRedirect("/sign-up?from=login")).toBe("/account");
    expect(getPostSignInRedirect("/forgot-password")).toBe("/account");
  });

  it("uses the first callback value when Next.js supplies an array", () => {
    expect(getPostSignInRedirect(["/account/orders", "/admin"])).toBe("/account/orders");
  });

  it("does not expose provider credential failure messages", () => {
    expect(
      getPublicSignInError({
        code: "INVALID_EMAIL_OR_PASSWORD",
        status: 401,
      }),
    ).toBe("Unable to sign in with those credentials.");

    expect(
      getPublicSignInError({
        code: "USER_NOT_FOUND",
        status: 401,
      }),
    ).toBe("Unable to sign in with those credentials.");
  });

  it("communicates throttling without leaking account state", () => {
    expect(getPublicSignInError({ status: 429 })).toBe(
      "Too many sign-in attempts. Try again shortly.",
    );
    expect(getPublicSignInError({ code: "RATE_LIMITED" })).toBe(
      "Too many sign-in attempts. Try again shortly.",
    );
  });
});
