import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { redactText, redactValue } from "@/lib/black-box/redact";
import { formatCurrency, formatDate } from "@/lib/format";
import { PayloadTooLargeError, readJsonWithLimit, readTextWithLimit } from "@/lib/request-body";
import { getTrustedClientIp, isSameOriginMutation } from "@/lib/request-security";
import { getSafeRedirect } from "@/lib/safe-redirect";
import {
  assertSafeWebhookUrl,
  isBlockedWebhookAddress,
  pinnedWebhookRequestOptions,
  resolveSafeWebhookTarget,
} from "@/lib/safe-webhook-url";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  itemListJsonLd,
  organizationJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from "@/modules/seo/structured-data";
import type { SeoSiteSettings } from "@/modules/seo/types";
import {
  SeoValidationError,
  isSafeDestination,
  normalizePath,
  parseRedirectFormData,
  parseSettingsFormData,
} from "@/modules/seo/validation";
import { canEncryptSettings, decryptSetting, encryptSetting } from "@/modules/settings/crypto";
import {
  SettingsValidationError,
  isMaintenanceWindowActive,
  parseBusinessSettings,
  parseMaintenanceSettings,
  parseNotificationSettings,
} from "@/modules/settings/validation";

describe("request body and request security boundaries", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads streamed text and JSON within the byte limit", async () => {
    const textRequest = new Request("https://example.com", { method: "POST", body: "hello" });
    await expect(readTextWithLimit(textRequest, 5)).resolves.toBe("hello");
    const jsonRequest = new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
    });
    await expect(readJsonWithLimit<{ ok: boolean }>(jsonRequest, 100)).resolves.toEqual({
      ok: true,
    });
  });

  it("rejects declared and streamed payloads above the limit", async () => {
    const declared = new Request("https://example.com", {
      method: "POST",
      headers: { "content-length": "10" },
      body: "x",
    });
    await expect(readTextWithLimit(declared, 5)).rejects.toBeInstanceOf(PayloadTooLargeError);
    const streamed = new Request("https://example.com", { method: "POST", body: "123456" });
    await expect(readTextWithLimit(streamed, 5)).rejects.toThrow(/exceeds 5 bytes/i);
  });

  it("accepts configured and runtime same-origin browser mutations while rejecting cross-site requests", () => {
    vi.stubEnv("APP_URL", "https://shop.example");

    expect(
      isSameOriginMutation(
        new Request("https://shop.example/api", {
          headers: { origin: "https://shop.example", "sec-fetch-site": "same-origin" },
        }),
      ),
    ).toBe(true);

    // Demo/local access may use a host or port different from APP_URL. The actual
    // request origin is still a valid same-origin CSRF boundary.
    expect(
      isSameOriginMutation(
        new Request("http://localhost:3100/api/admin/session", {
          headers: { origin: "http://localhost:3100", "sec-fetch-site": "same-origin" },
        }),
      ),
    ).toBe(true);

    expect(
      isSameOriginMutation(
        new Request("https://shop.example/api", {
          headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
        }),
      ),
    ).toBe(false);
  });

  it("accepts the browser Host authority when standalone request.url uses the bind address", () => {
    vi.stubEnv("APP_URL", "http://127.0.0.1:3000");

    const request = new Request("http://0.0.0.0:3000/admin/categories/example/archive", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });

    expect(isSameOriginMutation(request)).toBe(true);
  });

  it("only trusts forwarded request origins when proxy trust is explicit", () => {
    const headers = {
      origin: "https://demo.example",
      "sec-fetch-site": "same-origin",
      "x-forwarded-host": "demo.example",
      "x-forwarded-proto": "https",
    };

    vi.stubEnv("APP_URL", "http://127.0.0.1:3000");
    expect(isSameOriginMutation(new Request("http://127.0.0.1:3000/api", { headers }))).toBe(false);

    vi.stubEnv("TRUST_PROXY", "1");
    expect(isSameOriginMutation(new Request("http://127.0.0.1:3000/api", { headers }))).toBe(true);
  });

  it("only trusts the first forwarded IP when proxy trust is explicit", () => {
    const request = new Request("https://shop.example", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    expect(getTrustedClientIp(request)).toBeUndefined();
    vi.stubEnv("TRUST_PROXY", "1");
    expect(getTrustedClientIp(request)).toBe("203.0.113.10");
  });
});

describe("redirect and webhook URL safety", () => {
  it("keeps local redirects and rejects absolute or protocol-relative destinations", () => {
    expect(getSafeRedirect("/account/orders?tab=open")).toBe("/account/orders?tab=open");
    expect(getSafeRedirect(["/account", "/admin"])).toBe("/account");
    expect(getSafeRedirect("https://evil.example")).toBe("/account");
    expect(getSafeRedirect("//evil.example")).toBe("/account");
  });

  it("accepts a public HTTPS webhook IP and rejects common private/local destinations", async () => {
    await expect(assertSafeWebhookUrl("https://8.8.8.8/hooks")).resolves.toBeInstanceOf(URL);
    await expect(assertSafeWebhookUrl("http://8.8.8.8/hooks")).rejects.toThrow(/HTTPS/i);
    await expect(assertSafeWebhookUrl("https://user:pass@8.8.8.8/hooks")).rejects.toThrow(
      /credentials/i,
    );
    await expect(assertSafeWebhookUrl("https://127.0.0.1/hooks")).rejects.toThrow(
      /private or reserved/i,
    );
    await expect(assertSafeWebhookUrl("https://localhost/hooks")).rejects.toThrow(/not allowed/i);
  });

  it("rejects backslash-based redirects before browser URL normalization", () => {
    expect(getSafeRedirect("/\\\\evil.example")).toBe("/account");
    expect(getSafeRedirect("/orders\\receipt")).toBe("/account");
    expect(getSafeRedirect("/account\u0000/admin")).toBe("/account");
  });

  it.each([
    "0.1.2.3",
    "100.64.0.1",
    "198.18.0.1",
    "224.0.0.1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "fc00::1",
    "fe80::1",
    "2001:db8::1",
  ])("blocks reserved webhook address %s", (address) => {
    expect(isBlockedWebhookAddress(address)).toBe(true);
  });

  it("pins webhook delivery to the vetted DNS result to prevent rebinding", async () => {
    const resolver = vi.fn().mockResolvedValue([{ address: "8.8.8.8", family: 4 }]);
    const target = await resolveSafeWebhookTarget("https://hooks.example/path?q=1", resolver);
    expect(resolver).toHaveBeenCalledWith("hooks.example");
    expect(pinnedWebhookRequestOptions(target)).toMatchObject({
      hostname: "8.8.8.8",
      servername: "hooks.example",
      path: "/path?q=1",
    });
    await expect(
      resolveSafeWebhookTarget("https://hooks.example/path", async () => [
        { address: "8.8.8.8", family: 4 },
        { address: "127.0.0.1", family: 4 },
      ]),
    ).rejects.toThrow(/private or reserved/i);
  });
});

describe("error-data redaction", () => {
  it("redacts credentials, sensitive query values, card-like numbers, and URL queries", () => {
    const result = redactText(
      "Bearer abc.def token=secret 4111111111111111 https://user:pass@example.com/path?q=secret#hash",
    );
    expect(result).not.toContain("abc.def");
    expect(result).not.toContain("4111111111111111");
    expect(result).not.toContain("user:pass");
    expect(result).not.toContain("q=secret");
  });

  it("redacts sensitive keys recursively and bounds arrays and nesting", () => {
    expect(
      redactValue({
        password: "secret",
        profile: { email: "ada@example.com", apiKey: "key" },
      }),
    ).toEqual({
      password: "[REDACTED]",
      profile: { email: "ada@example.com", apiKey: "[REDACTED]" },
    });
    expect(redactValue(Array.from({ length: 60 }, (_, index) => index))).toHaveLength(50);
  });

  it("serializes Error objects without leaking secrets", () => {
    const result = redactValue(new Error("password=hunter2"));
    expect(result).toMatchObject({ name: "Error", message: "password=[REDACTED]" });
  });
});

function validBusinessForm() {
  const form = new FormData();
  form.set("brandName", " Crafty ");
  form.set("currencyCode", "inr");
  form.set("countryCode", "in");
  form.set("locale", "en-IN");
  form.set("timezone", "Asia/Kolkata");
  form.set("contactEmail", " OWNER@EXAMPLE.COM ");
  form.set("contactPhone", "+91 (98765) 43210");
  form.set("version", "2");
  return form;
}

describe("business and notification settings", () => {
  it("normalizes business identity, email, phone, and locale fields", () => {
    expect(parseBusinessSettings(validBusinessForm())).toMatchObject({
      brandName: "Crafty",
      currencyCode: "INR",
      countryCode: "IN",
      contactEmail: "owner@example.com",
      contactPhone: "+919876543210",
      version: 2,
    });
  });

  it("validates ISO codes, GSTINs, email addresses, and HTTPS brand URLs", () => {
    const form = validBusinessForm();
    form.set("currencyCode", "RUPEES");
    expect(() => parseBusinessSettings(form)).toThrow(SettingsValidationError);
    form.set("currencyCode", "INR");
    form.set("gstin", "invalid");
    expect(() => parseBusinessSettings(form)).toThrow(/highlighted/i);
    form.delete("gstin");
    form.set("logoUrl", "http://example.com/logo.png");
    expect(() => parseBusinessSettings(form)).toThrow(SettingsValidationError);
  });

  it("requires a webhook URL when notifications are enabled", () => {
    const form = new FormData();
    form.set("webhookEnabled", "on");
    form.set("version", "1");
    expect(() => parseNotificationSettings(form)).toThrow(SettingsValidationError);
    form.set("webhookUrl", "https://hooks.example.com/crafty");
    form.set("lowStockEnabled", "on");
    expect(parseNotificationSettings(form)).toMatchObject({
      webhookEnabled: true,
      webhookUrl: "https://hooks.example.com/crafty",
      lowStockEnabled: true,
      version: 1,
    });
  });

  it("rejects partially numeric versions such as '2junk' instead of accepting version 2", () => {
    const business = validBusinessForm();
    business.set("version", "2junk");
    expect(() => parseBusinessSettings(business)).toThrow(/updated elsewhere/i);

    const notifications = new FormData();
    notifications.set("version", "2junk");
    expect(() => parseNotificationSettings(notifications)).toThrow(/updated elsewhere/i);

    const maintenance = new FormData();
    maintenance.set("title", "Maintenance");
    maintenance.set("message", "Back soon");
    maintenance.set("version", "2junk");
    expect(() => parseMaintenanceSettings(maintenance)).toThrow(/updated elsewhere/i);
  });

  it("associates an invalid WhatsApp number error with whatsappNumber, not contactPhone", () => {
    const form = validBusinessForm();
    form.set("whatsappNumber", "not-a-phone");
    expect(() => parseBusinessSettings(form)).toThrow(SettingsValidationError);
    try {
      parseBusinessSettings(form);
    } catch (error) {
      expect(error).toBeInstanceOf(SettingsValidationError);
      expect((error as SettingsValidationError).fieldErrors).toHaveProperty("whatsappNumber");
      expect((error as SettingsValidationError).fieldErrors).not.toHaveProperty("contactPhone");
    }
  });
});

describe("maintenance settings", () => {
  it("parses a valid maintenance interval", () => {
    const form = new FormData();
    form.set("maintenanceEnabled", "on");
    form.set("title", "Scheduled maintenance");
    form.set("message", "We will be back shortly.");
    form.set("startsAt", "2026-08-14T12:00:00.000Z");
    form.set("endsAt", "2026-08-14T13:00:00.000Z");
    form.set("version", "1");
    expect(parseMaintenanceSettings(form)).toMatchObject({
      maintenanceEnabled: true,
      publicCatalogEnabled: false,
      startsAt: "2026-08-14T12:00:00.000Z",
      endsAt: "2026-08-14T13:00:00.000Z",
    });
  });

  it("rejects intervals whose end is not later than the start", () => {
    const form = new FormData();
    form.set("title", "Maintenance");
    form.set("message", "Back soon");
    form.set("startsAt", "2026-08-14T13:00:00.000Z");
    form.set("endsAt", "2026-08-14T13:00:00.000Z");
    form.set("version", "1");
    expect(() => parseMaintenanceSettings(form)).toThrow(SettingsValidationError);
  });

  it("activates only inside a closed-open maintenance window when the public catalog is off", () => {
    const base = {
      maintenanceEnabled: true,
      publicCatalogEnabled: false,
      startsAt: "2026-08-14T12:00:00.000Z",
      endsAt: "2026-08-14T13:00:00.000Z",
    };
    expect(isMaintenanceWindowActive(base, new Date("2026-08-14T12:00:00.000Z"))).toBe(true);
    expect(isMaintenanceWindowActive(base, new Date("2026-08-14T13:00:00.000Z"))).toBe(false);
    expect(
      isMaintenanceWindowActive(
        { ...base, publicCatalogEnabled: true },
        new Date("2026-08-14T12:30:00.000Z"),
      ),
    ).toBe(false);
  });
});

describe("encrypted settings", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips AES-256-GCM ciphertext and rejects tampering", () => {
    vi.stubEnv("SETTINGS_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
    expect(canEncryptSettings()).toBe(true);
    const encrypted = encryptSetting("webhook-secret");
    expect(encrypted).toMatch(/^v1:/);
    expect(encrypted).not.toContain("webhook-secret");
    expect(decryptSetting(encrypted)).toBe("webhook-secret");
    expect(decryptSetting(`${encrypted}x`)).toBeNull();
  });

  it("requires a valid 32-byte key for encryption", () => {
    vi.stubEnv("SETTINGS_ENCRYPTION_KEY", "short");
    expect(() => encryptSetting("secret")).toThrow(/exactly 32 bytes/i);
    vi.stubEnv("SETTINGS_ENCRYPTION_KEY", "");
    expect(canEncryptSettings()).toBe(false);
    expect(() => encryptSetting("secret")).toThrow(/is required/i);
    expect(decryptSetting("v1:a:b:c")).toBeNull();
  });
});

describe("SEO validation and structured data", () => {
  it("normalizes managed paths and accepts only local or HTTPS destinations", () => {
    expect(normalizePath("https://shop.example//old/path/?q=1#x")).toBe("/old/path");
    expect(isSafeDestination("/products/ring")).toBe(true);
    expect(isSafeDestination("//evil.example")).toBe(false);
    expect(isSafeDestination("https://example.com/path")).toBe(true);
    expect(isSafeDestination("http://example.com/path")).toBe(false);
  });

  it("parses a safe managed redirect", () => {
    const form = new FormData();
    form.set("sourcePath", "old/ring/");
    form.set("destinationPath", "/products/ring");
    form.set("statusCode", "308");
    form.set("preserveQuery", "on");
    form.set("isActive", "on");
    form.set("version", "2");
    expect(parseRedirectFormData(form)).toEqual({
      sourcePath: "/old/ring",
      destinationPath: "/products/ring",
      statusCode: 308,
      preserveQuery: true,
      isActive: true,
      version: 2,
    });
  });

  it("rejects reserved sources, loops, unsafe destinations, and unsupported status codes", () => {
    const form = new FormData();
    form.set("sourcePath", "/admin/old");
    form.set("destinationPath", "/admin/old");
    form.set("statusCode", "301");
    expect(() => parseRedirectFormData(form)).toThrow(SeoValidationError);
  });

  it("normalizes organization settings and validates social URLs", () => {
    const form = new FormData();
    form.set("organizationName", "Crafty");
    form.set("organizationType", "OnlineStore");
    form.set("countryCode", "in");
    form.set("socialProfiles", "https://instagram.com/crafty\nhttps://example.com/crafty");
    expect(parseSettingsFormData(form)).toMatchObject({
      organizationName: "Crafty",
      organizationType: "OnlineStore",
      countryCode: "IN",
      socialProfiles: ["https://instagram.com/crafty", "https://example.com/crafty"],
    });
    form.set("socialProfiles", "http://example.com");
    expect(() => parseSettingsFormData(form)).toThrow(/highlighted SEO settings/i);
  });

  it("emits escaped and internally consistent JSON-LD", () => {
    const settings: SeoSiteSettings = {
      organizationName: "Crafty <Shop>",
      legalName: null,
      organizationType: "OnlineStore",
      description: null,
      logoUrl: null,
      defaultSocialImageUrl: null,
      contactEmail: "hello@example.com",
      contactPhone: null,
      streetAddress: null,
      locality: "Bengaluru",
      region: "Karnataka",
      postalCode: "560001",
      countryCode: "IN",
      socialProfiles: ["https://instagram.com/crafty"],
      defaultTitle: null,
      defaultDescription: null,
      version: 1,
    };
    expect(organizationJsonLd(settings)).toMatchObject({
      "@type": "OnlineStore",
      name: "Crafty <Shop>",
      address: { addressLocality: "Bengaluru", addressCountry: "IN" },
    });
    expect(websiteJsonLd()).toMatchObject({ "@type": "WebSite" });
    expect(
      breadcrumbJsonLd([{ label: "Home", href: "/" }, { label: "Ring" }]).itemListElement,
    ).toHaveLength(2);
    expect(
      itemListJsonLd("Rings", "/rings", [
        {
          id: "product-1",
          name: "Pearl Ring",
          slug: "pearl-ring",
          shortDescription: null,
          cover: null,
          hover: null,
          minimumPriceInPaise: 100,
          maximumPriceInPaise: 100,
          compareAtPriceInPaise: null,
          isFeatured: false,
          madeToOrder: false,
          customizable: false,
          isAvailable: true,
          labels: [],
          colors: [],
          categoryName: "Rings",
        },
      ]).numberOfItems,
    ).toBe(1);
    expect(absoluteUrl("/rings")).toMatch(/\/rings$/);
    expect(serializeJsonLd({ text: "</script>" })).not.toContain("<");
  });
});

describe("shared formatting", () => {
  it("formats INR currency and valid dates", () => {
    expect(formatCurrency(1234.5)).toMatch(/1,234\.5/);
    expect(formatDate(new Date("2026-08-14T00:00:00.000Z"))).toMatch(/14.*Aug.*2026/);
  });

  it("rejects invalid dates", () => {
    expect(() => formatDate("not-a-date")).toThrow(TypeError);
  });
});
