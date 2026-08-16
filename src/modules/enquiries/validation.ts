import {
  ENQUIRY_ATTACHMENT_MAX_BYTES,
  ENQUIRY_CONTACT_PREFERENCES,
  ENQUIRY_MAX_ATTACHMENTS,
  ENQUIRY_TYPES,
  type EnquiryContactPreferenceValue,
  type EnquiryTypeValue,
} from "@/modules/enquiries/constants";
import type { CreateEnquiryInput, EnquiryAttachmentInput } from "@/modules/enquiries/types";

export class EnquiryValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message);
  }
}

function text(formData: FormData, key: string, max: number): string | undefined {
  const value = formData.get(key);
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, max) : undefined;
}

function requiredText(
  formData: FormData,
  key: string,
  max: number,
  label: string,
  errors: Record<string, string>,
): string {
  const value = text(formData, key, max);
  if (!value) errors[key] = `${label} is required.`;
  return value ?? "";
}

function parseMoney(value: string | undefined, key: string, errors: Record<string, string>) {
  if (!value) return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) {
    errors[key] = "Enter a valid non-negative amount.";
    return undefined;
  }
  return Math.round(amount * 100);
}

function isStrictDate(raw: string, date: Date): boolean {
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [, year, month, day] = match;
  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() + 1 === Number(month) &&
    date.getUTCDate() === Number(day)
  );
}

function parseAttachments(value: FormDataEntryValue | null, errors: Record<string, string>) {
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) throw new Error();
    if (parsed.length > ENQUIRY_MAX_ATTACHMENTS) {
      errors.attachments = `Attach no more than ${ENQUIRY_MAX_ATTACHMENTS} reference images.`;
    }
    const attachments: EnquiryAttachmentInput[] = [];
    for (const item of parsed.slice(0, ENQUIRY_MAX_ATTACHMENTS)) {
      if (!item || typeof item !== "object") {
        errors.attachments = "Reference image metadata is invalid.";
        continue;
      }
      const record = item as Record<string, unknown>;
      if (
        typeof record.fileId !== "string" ||
        typeof record.name !== "string" ||
        typeof record.url !== "string" ||
        typeof record.filePath !== "string"
      ) {
        errors.attachments = "Reference image metadata is incomplete.";
        continue;
      }
      const filePath = record.filePath.slice(0, 1000);
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(record.url);
      } catch {
        errors.attachments = "A reference image URL is invalid.";
        continue;
      }
      if (parsedUrl.protocol !== "https:") {
        errors.attachments = "Reference images must use HTTPS.";
        continue;
      }
      const mimeType =
        typeof record.mimeType === "string" ? record.mimeType.slice(0, 120) : undefined;
      const sizeBytes =
        typeof record.sizeBytes === "number" && Number.isSafeInteger(record.sizeBytes)
          ? record.sizeBytes
          : undefined;
      if (!filePath.startsWith("/crafty/enquiries/")) {
        errors.attachments = "Reference image path is invalid.";
        continue;
      }
      if (mimeType && !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(mimeType)) {
        errors.attachments = "Reference image type is not supported.";
        continue;
      }
      if (sizeBytes !== undefined && (sizeBytes <= 0 || sizeBytes > ENQUIRY_ATTACHMENT_MAX_BYTES)) {
        errors.attachments = "Reference image size is invalid.";
        continue;
      }
      attachments.push({
        fileId: record.fileId.slice(0, 200),
        name: record.name.slice(0, 240),
        url: record.url.slice(0, 2000),
        filePath,
        ...(typeof record.thumbnailUrl === "string"
          ? { thumbnailUrl: record.thumbnailUrl.slice(0, 2000) }
          : {}),
        ...(mimeType ? { mimeType } : {}),
        ...(sizeBytes !== undefined ? { sizeBytes } : {}),
      });
    }
    return attachments;
  } catch {
    errors.attachments = "Reference images could not be read. Remove them and upload again.";
    return [];
  }
}

export function parseEnquiryFormData(formData: FormData): CreateEnquiryInput {
  const errors: Record<string, string> = {};
  const rawType = text(formData, "type", 30) ?? "GENERAL";
  const type = ENQUIRY_TYPES.includes(rawType as EnquiryTypeValue)
    ? (rawType as EnquiryTypeValue)
    : "GENERAL";
  if (!ENQUIRY_TYPES.includes(rawType as EnquiryTypeValue)) {
    errors.type = "Choose a valid enquiry type.";
  }
  const customerName = requiredText(formData, "customerName", 160, "Name", errors);
  const customerEmail = text(formData, "customerEmail", 320)?.toLowerCase();
  const customerPhone = text(formData, "customerPhone", 40);
  if (!customerEmail && !customerPhone) {
    errors.customerEmail = "Provide an email address or phone number.";
    errors.customerPhone = "Provide an email address or phone number.";
  }
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    errors.customerEmail = "Enter a valid email address.";
  }
  const message = requiredText(formData, "message", 5000, "Message", errors);
  if (message && message.length < 12) errors.message = "Please add a little more detail.";
  const quantityRaw = Number(text(formData, "quantity", 6) ?? "1");
  const quantity =
    Number.isInteger(quantityRaw) && quantityRaw >= 1 && quantityRaw <= 9999 ? quantityRaw : 1;
  if (quantityRaw !== quantity) errors.quantity = "Quantity must be between 1 and 9,999.";
  const preferenceRaw = text(formData, "contactPreference", 20);
  const contactPreference = ENQUIRY_CONTACT_PREFERENCES.includes(
    preferenceRaw as EnquiryContactPreferenceValue,
  )
    ? (preferenceRaw as EnquiryContactPreferenceValue)
    : undefined;
  if (preferenceRaw && !contactPreference) {
    errors.contactPreference = "Choose a valid contact preference.";
  }
  if (contactPreference === "EMAIL" && !customerEmail) {
    errors.contactPreference = "Email is required for email contact.";
  }
  if ((contactPreference === "PHONE" || contactPreference === "WHATSAPP") && !customerPhone) {
    errors.contactPreference = "A phone number is required for this contact method.";
  }
  const budgetMinPaise = parseMoney(text(formData, "budgetMin", 30), "budgetMin", errors);
  const budgetMaxPaise = parseMoney(text(formData, "budgetMax", 30), "budgetMax", errors);
  if (
    budgetMinPaise !== undefined &&
    budgetMaxPaise !== undefined &&
    budgetMaxPaise < budgetMinPaise
  ) {
    errors.budgetMax = "Maximum budget must be at least the minimum budget.";
  }
  const desiredRaw = text(formData, "desiredByDate", 20);
  const desiredByDate = desiredRaw ? new Date(`${desiredRaw}T12:00:00.000Z`) : undefined;
  if (
    desiredRaw &&
    (!desiredByDate ||
      Number.isNaN(desiredByDate.getTime()) ||
      !isStrictDate(desiredRaw, desiredByDate))
  ) {
    errors.desiredByDate = "Enter a valid date.";
  }
  const website = text(formData, "website", 100);
  if (website) errors.form = "The form could not be submitted.";
  const startedAt = Number(text(formData, "startedAt", 30));
  const elapsed = Date.now() - startedAt;
  if (!Number.isFinite(startedAt) || elapsed < 1500 || elapsed > 24 * 60 * 60 * 1000) {
    errors.form = "Please reload the page and submit the form again.";
  }
  if (formData.get("consent") !== "on") errors.consent = "Consent is required.";
  const attachments = parseAttachments(formData.get("attachments"), errors);

  if (Object.keys(errors).length) {
    throw new EnquiryValidationError("Please correct the highlighted fields.", errors);
  }

  const productId = text(formData, "productId", 80);
  const variantId = text(formData, "variantId", 80);
  const subject = text(formData, "subject", 200);
  const preferredColor = text(formData, "preferredColor", 120);
  const preferredMaterial = text(formData, "preferredMaterial", 160);
  const preferredSize = text(formData, "preferredSize", 120);
  const engravingText = text(formData, "engravingText", 160);

  return {
    type,
    customerName,
    message,
    quantity,
    attachments,
    ...(customerEmail ? { customerEmail } : {}),
    ...(customerPhone ? { customerPhone } : {}),
    ...(contactPreference ? { contactPreference } : {}),
    ...(productId ? { productId } : {}),
    ...(variantId ? { variantId } : {}),
    ...(subject ? { subject } : {}),
    ...(preferredColor ? { preferredColor } : {}),
    ...(preferredMaterial ? { preferredMaterial } : {}),
    ...(preferredSize ? { preferredSize } : {}),
    ...(engravingText ? { engravingText } : {}),
    ...(budgetMinPaise !== undefined ? { budgetMinPaise } : {}),
    ...(budgetMaxPaise !== undefined ? { budgetMaxPaise } : {}),
    ...(desiredByDate ? { desiredByDate } : {}),
  };
}

export function normalizeEnquiryTrackingToken(value: string): string | null {
  const token = value.trim();
  return /^[a-f0-9]{32}$/i.test(token) ? token.toLowerCase() : null;
}
