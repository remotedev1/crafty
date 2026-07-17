import type {
  EnquiryContactPreferenceValue,
  EnquiryPriorityValue,
  EnquiryStatusValue,
  EnquiryTypeValue,
} from "@/modules/enquiries/constants";

export type EnquiryAttachmentInput = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  mimeType?: string;
  sizeBytes?: number;
}>;

export type CreateEnquiryInput = Readonly<{
  type: EnquiryTypeValue;
  productId?: string;
  variantId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  contactPreference?: EnquiryContactPreferenceValue;
  subject?: string;
  message: string;
  quantity: number;
  preferredColor?: string;
  preferredMaterial?: string;
  preferredSize?: string;
  engravingText?: string;
  budgetMinPaise?: number;
  budgetMaxPaise?: number;
  desiredByDate?: Date;
  attachments: readonly EnquiryAttachmentInput[];
}>;

export type EnquiryActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type EnquiryListItem = Readonly<{
  id: string;
  referenceNo: string;
  trackingToken: string;
  type: EnquiryTypeValue;
  status: EnquiryStatusValue;
  priority: EnquiryPriorityValue;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  productName: string | null;
  assignedToName: string | null;
  createdAt: Date;
  updatedAt: Date;
}>;

export type EnquiryAttachmentRecord = EnquiryAttachmentInput &
  Readonly<{
    id: string;
    createdAt: Date;
  }>;

export type EnquiryEventRecord = Readonly<{
  id: string;
  type: string;
  previousStatus: EnquiryStatusValue | null;
  newStatus: EnquiryStatusValue | null;
  note: string | null;
  actorName: string | null;
  createdAt: Date;
}>;

export type EnquiryDetail = Readonly<{
  id: string;
  referenceNo: string;
  trackingToken: string;
  type: EnquiryTypeValue;
  status: EnquiryStatusValue;
  priority: EnquiryPriorityValue;
  contactPreference: EnquiryContactPreferenceValue | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  subject: string | null;
  message: string;
  quantity: number;
  preferredColor: string | null;
  preferredMaterial: string | null;
  preferredSize: string | null;
  engravingText: string | null;
  budgetMinPaise: number | null;
  budgetMaxPaise: number | null;
  desiredByDate: Date | null;
  adminNotes: string | null;
  productId: string | null;
  productName: string | null;
  productSlug: string | null;
  variantId: string | null;
  variantName: string | null;
  variantSku: string | null;
  assignedToId: string | null;
  assignedToName: string | null;
  version: number;
  contactedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  attachments: readonly EnquiryAttachmentRecord[];
  events: readonly EnquiryEventRecord[];
}>;

export type EnquirySummary = Readonly<{
  total: number;
  newCount: number;
  inProgress: number;
  quoted: number;
  urgent: number;
  closed: number;
}>;

export type PublicEnquiryContext = Readonly<{
  productId: string;
  productName: string;
  productSlug: string;
  customizable: boolean;
  variants: readonly Readonly<{ id: string; name: string; sku: string }>[];
}>;

export type AssignableUser = Readonly<{ id: string; name: string; email: string }>;
