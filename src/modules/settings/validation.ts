import type {
  BusinessSettingsInput,
  MaintenanceSettingsInput,
  NotificationSettingsInput,
} from "@/modules/settings/types";

export class SettingsValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "SettingsValidationError";
  }
}

function text(formData: FormData, name: string, max = 500): string | null {
  const value = formData.get(name);
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length > max) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      [name]: `Use ${max} characters or fewer.`,
    });
  }
  return normalized;
}

function requiredText(formData: FormData, name: string, max = 500): string {
  const value = text(formData, name, max);
  if (!value) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      [name]: "This field is required.",
    });
  }
  return value;
}

function checkbox(formData: FormData, name: string): boolean {
  return formData.get(name) === "on";
}

function integer(formData: FormData, name: string): number {
  const raw = formData.get(name);
  const normalized = typeof raw === "string" ? raw.trim() : "";
  const value = /^\d+$/.test(normalized) ? Number(normalized) : Number.NaN;
  if (!Number.isInteger(value) || value < 1) {
    throw new SettingsValidationError("The settings were updated elsewhere. Reload and try again.");
  }
  return value;
}

function optionalEmail(value: string | null, field: string): string | null {
  if (!value) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      [field]: "Enter a valid email address.",
    });
  }
  return value.toLowerCase();
}

function optionalHttpsUrl(value: string | null, field: string): string | null {
  if (!value) return null;
  if (value.startsWith("/api/brand/")) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") throw new Error("https required");
    return parsed.toString();
  } catch {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      [field]: "Enter a valid HTTPS URL or a managed brand asset path.",
    });
  }
}

function normalizePhone(value: string | null, field: string): string | null {
  if (!value) return null;
  const normalized = value.replace(/[\s()-]/g, "");
  if (!/^\+?[0-9]{7,15}$/.test(normalized)) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      [field]: "Use 7-15 digits, optionally beginning with +.",
    });
  }
  return normalized;
}

export function parseBusinessSettings(formData: FormData): BusinessSettingsInput {
  const brandName = requiredText(formData, "brandName", 100);
  const currencyCode = requiredText(formData, "currencyCode", 3).toUpperCase();
  const countryCode = requiredText(formData, "countryCode", 2).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      currencyCode: "Use a three-letter ISO currency code such as INR.",
    });
  }
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      countryCode: "Use a two-letter country code such as IN.",
    });
  }
  const gstin = text(formData, "gstin", 15)?.toUpperCase() ?? null;
  if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      gstin: "Enter a valid 15-character GSTIN.",
    });
  }
  return {
    brandName,
    legalName: text(formData, "legalName", 160),
    gstin,
    currencyCode,
    locale: requiredText(formData, "locale", 20),
    timezone: requiredText(formData, "timezone", 80),
    contactEmail: optionalEmail(text(formData, "contactEmail", 254), "contactEmail"),
    supportEmail: optionalEmail(text(formData, "supportEmail", 254), "supportEmail"),
    contactPhone: normalizePhone(text(formData, "contactPhone", 30), "contactPhone"),
    whatsappNumber: normalizePhone(text(formData, "whatsappNumber", 30), "whatsappNumber"),
    streetAddress: text(formData, "streetAddress", 300),
    locality: text(formData, "locality", 100),
    region: text(formData, "region", 100),
    postalCode: text(formData, "postalCode", 20),
    countryCode,
    logoUrl: optionalHttpsUrl(text(formData, "logoUrl", 1000), "logoUrl"),
    logoFileId: text(formData, "logoFileId", 200),
    faviconUrl: optionalHttpsUrl(text(formData, "faviconUrl", 1000), "faviconUrl"),
    faviconFileId: text(formData, "faviconFileId", 200),
    announcementText: text(formData, "announcementText", 180),
    instagramUrl: optionalHttpsUrl(text(formData, "instagramUrl", 1000), "instagramUrl"),
    facebookUrl: optionalHttpsUrl(text(formData, "facebookUrl", 1000), "facebookUrl"),
    version: integer(formData, "version"),
  };
}

export function parseNotificationSettings(formData: FormData): NotificationSettingsInput {
  const webhookEnabled = checkbox(formData, "webhookEnabled");
  const webhookUrl = optionalHttpsUrl(text(formData, "webhookUrl", 1000), "webhookUrl");
  if (webhookEnabled && !webhookUrl) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      webhookUrl: "A webhook URL is required when delivery is enabled.",
    });
  }
  const secret = text(formData, "webhookSecret", 500);
  return {
    webhookEnabled,
    webhookUrl,
    webhookSecret: secret,
    preserveWebhookSecret: checkbox(formData, "preserveWebhookSecret"),
    lowStockEnabled: checkbox(formData, "lowStockEnabled"),
    outOfStockEnabled: checkbox(formData, "outOfStockEnabled"),
    enquiryReceivedEnabled: checkbox(formData, "enquiryReceivedEnabled"),
    reviewSubmittedEnabled: checkbox(formData, "reviewSubmittedEnabled"),
    importCompletedEnabled: checkbox(formData, "importCompletedEnabled"),
    importFailedEnabled: checkbox(formData, "importFailedEnabled"),
    saleCompletedEnabled: checkbox(formData, "saleCompletedEnabled"),
    maintenanceChangedEnabled: checkbox(formData, "maintenanceChangedEnabled"),
    version: integer(formData, "version"),
  };
}

function optionalDate(formData: FormData, name: string): string | null {
  const value = text(formData, name, 40);
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      [name]: "Enter a valid date and time.",
    });
  }
  return date.toISOString();
}

export function parseMaintenanceSettings(formData: FormData): MaintenanceSettingsInput {
  const startsAt = optionalDate(formData, "startsAt");
  const endsAt = optionalDate(formData, "endsAt");
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
    throw new SettingsValidationError("Please correct the highlighted fields.", {
      endsAt: "The end time must be later than the start time.",
    });
  }
  return {
    maintenanceEnabled: checkbox(formData, "maintenanceEnabled"),
    publicCatalogEnabled: checkbox(formData, "publicCatalogEnabled"),
    title: requiredText(formData, "title", 120),
    message: requiredText(formData, "message", 1000),
    startsAt,
    endsAt,
    showContactDetails: checkbox(formData, "showContactDetails"),
    allowIndexing: checkbox(formData, "allowIndexing"),
    version: integer(formData, "version"),
  };
}

export function isMaintenanceWindowActive(
  settings: Readonly<{
    maintenanceEnabled: boolean;
    publicCatalogEnabled: boolean;
    startsAt: string | Date | null;
    endsAt: string | Date | null;
  }>,
  now = new Date(),
): boolean {
  if (!settings.maintenanceEnabled || settings.publicCatalogEnabled) return false;
  if (settings.startsAt && now < new Date(settings.startsAt)) return false;
  if (settings.endsAt && now >= new Date(settings.endsAt)) return false;
  return true;
}
