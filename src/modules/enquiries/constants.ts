export const ENQUIRY_PAGE_SIZE = 24;
export const ENQUIRY_MAX_ATTACHMENTS = 3;
export const ENQUIRY_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;

export const ENQUIRY_TYPES = ["PRODUCT", "CUSTOMIZATION", "GENERAL"] as const;
export type EnquiryTypeValue = (typeof ENQUIRY_TYPES)[number];

export const ENQUIRY_STATUSES = [
  "NEW",
  "IN_REVIEW",
  "CONTACTED",
  "QUOTED",
  "APPROVED",
  "CLOSED",
  "CANCELLED",
] as const;
export type EnquiryStatusValue = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type EnquiryPriorityValue = (typeof ENQUIRY_PRIORITIES)[number];

export const ENQUIRY_CONTACT_PREFERENCES = ["EMAIL", "WHATSAPP", "PHONE"] as const;
export type EnquiryContactPreferenceValue = (typeof ENQUIRY_CONTACT_PREFERENCES)[number];

export const enquiryTypeLabels: Record<EnquiryTypeValue, string> = {
  PRODUCT: "Product enquiry",
  CUSTOMIZATION: "Custom jewellery request",
  GENERAL: "General enquiry",
};

export const enquiryStatusLabels: Record<EnquiryStatusValue, string> = {
  NEW: "New",
  IN_REVIEW: "In review",
  CONTACTED: "Contacted",
  QUOTED: "Quoted",
  APPROVED: "Approved",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

export const enquiryPriorityLabels: Record<EnquiryPriorityValue, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};
