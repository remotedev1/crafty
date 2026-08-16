export class SetupValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "SetupValidationError";
  }
}

function required(formData: FormData, name: string, max: number) {
  const raw = formData.get(name);
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value)
    throw new SetupValidationError("Please complete the required fields.", { [name]: "Required." });
  if (value.length > max)
    throw new SetupValidationError("Please correct the highlighted fields.", {
      [name]: `Use ${max} characters or fewer.`,
    });
  return value;
}

function optional(formData: FormData, name: string, max: number) {
  const raw = formData.get(name);
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.length > max)
    throw new SetupValidationError("Please correct the highlighted fields.", {
      [name]: `Use ${max} characters or fewer.`,
    });
  return value;
}

function email(value: string, name: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new SetupValidationError("Please correct the highlighted fields.", {
      [name]: "Enter a valid email address.",
    });
  }
  return value.toLowerCase();
}

export function parseSetupForm(formData: FormData) {
  const password = required(formData, "adminPassword", 128);
  const confirm = required(formData, "adminPasswordConfirm", 128);
  if (password.length < 12) {
    throw new SetupValidationError("Please correct the highlighted fields.", {
      adminPassword: "Use at least 12 characters.",
    });
  }
  if (password !== confirm) {
    throw new SetupValidationError("Please correct the highlighted fields.", {
      adminPasswordConfirm: "Passwords do not match.",
    });
  }

  const currencyCode = required(formData, "currencyCode", 3).toUpperCase();
  const countryCode = required(formData, "countryCode", 2).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyCode))
    throw new SetupValidationError("Please correct the highlighted fields.", {
      currencyCode: "Use a 3-letter currency code.",
    });
  if (!/^[A-Z]{2}$/.test(countryCode))
    throw new SetupValidationError("Please correct the highlighted fields.", {
      countryCode: "Use a 2-letter country code.",
    });

  return {
    installationKey: required(formData, "installationKey", 500),
    brandName: required(formData, "brandName", 100),
    legalName: optional(formData, "legalName", 160),
    announcementText: optional(formData, "announcementText", 180),
    contactEmail: email(required(formData, "contactEmail", 254), "contactEmail"),
    contactPhone: optional(formData, "contactPhone", 30),
    countryCode,
    currencyCode,
    locale: required(formData, "locale", 20),
    timezone: required(formData, "timezone", 80),
    adminName: required(formData, "adminName", 120),
    adminEmail: email(required(formData, "adminEmail", 254), "adminEmail"),
    adminPassword: password,
    publicCatalogEnabled: formData.get("publicCatalogEnabled") === "on",
  } as const;
}

export async function parseLogo(formData: FormData) {
  const candidate = formData.get("logo");
  if (!(candidate instanceof File) || candidate.size === 0) return null;
  const allowed = new Set(["image/png", "image/jpeg", "image/webp"]);
  if (!allowed.has(candidate.type)) {
    throw new SetupValidationError("Please correct the highlighted fields.", {
      logo: "Use PNG, JPG, or WebP.",
    });
  }
  if (candidate.size > 512 * 1024) {
    throw new SetupValidationError("Please correct the highlighted fields.", {
      logo: "Keep the logo at or below 512 KB.",
    });
  }
  return {
    mimeType: candidate.type,
    data: new Uint8Array(await candidate.arrayBuffer()),
    byteSize: candidate.size,
  } as const;
}
