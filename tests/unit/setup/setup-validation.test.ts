import { describe, expect, it } from "vitest";

import { parseSetupForm } from "@/modules/setup/validation";

function validForm() {
  const form = new FormData();
  form.set("installationKey", "install-secret");
  form.set("brandName", "My Store");
  form.set("contactEmail", "owner@example.com");
  form.set("currencyCode", "INR");
  form.set("countryCode", "IN");
  form.set("locale", "en-IN");
  form.set("timezone", "Asia/Kolkata");
  form.set("adminName", "Owner");
  form.set("adminEmail", "admin@example.com");
  form.set("adminPassword", "LongSecurePass123!");
  form.set("adminPasswordConfirm", "LongSecurePass123!");
  return form;
}

describe("first-run setup validation", () => {
  it("normalizes deployment defaults", () => {
    const result = parseSetupForm(validForm());
    expect(result.brandName).toBe("My Store");
    expect(result.adminEmail).toBe("admin@example.com");
    expect(result.currencyCode).toBe("INR");
  });

  it("rejects mismatched owner passwords", () => {
    const form = validForm();
    form.set("adminPasswordConfirm", "DifferentSecure123!");
    expect(() => parseSetupForm(form)).toThrow(/highlighted/i);
  });

  it("requires at least 12 password characters", () => {
    const form = validForm();
    form.set("adminPassword", "short");
    form.set("adminPasswordConfirm", "short");
    expect(() => parseSetupForm(form)).toThrow(/highlighted/i);
  });
});
