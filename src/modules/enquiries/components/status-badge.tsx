import { Badge } from "@/components/ui/badge";

import {
  enquiryPriorityLabels,
  enquiryStatusLabels,
  type EnquiryPriorityValue,
  type EnquiryStatusValue,
} from "@/modules/enquiries/constants";

const statusTone: Record<EnquiryStatusValue, "neutral" | "primary" | "warning" | "success" | "danger"> = {
  NEW: "primary",
  IN_REVIEW: "warning",
  CONTACTED: "primary",
  QUOTED: "warning",
  APPROVED: "success",
  CLOSED: "neutral",
  CANCELLED: "danger",
};

const priorityTone: Record<EnquiryPriorityValue, "neutral" | "primary" | "warning" | "danger"> = {
  LOW: "neutral",
  NORMAL: "neutral",
  HIGH: "warning",
  URGENT: "danger",
};

export function EnquiryStatusBadge({ status }: Readonly<{ status: EnquiryStatusValue }>) {
  return <Badge tone={statusTone[status]}>{enquiryStatusLabels[status]}</Badge>;
}

export function EnquiryPriorityBadge({ priority }: Readonly<{ priority: EnquiryPriorityValue }>) {
  return <Badge tone={priorityTone[priority]} className="border border-current/20">{enquiryPriorityLabels[priority]}</Badge>;
}
