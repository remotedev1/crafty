import {
  enquiryPriorityLabels,
  enquiryStatusLabels,
  type EnquiryPriorityValue,
  type EnquiryStatusValue,
} from "@/modules/enquiries/constants";

const statusClass: Record<EnquiryStatusValue, string> = {
  NEW: "bg-blue-50 text-blue-800",
  IN_REVIEW: "bg-amber-50 text-amber-800",
  CONTACTED: "bg-violet-50 text-violet-800",
  QUOTED: "bg-cyan-50 text-cyan-800",
  APPROVED: "bg-emerald-50 text-emerald-800",
  CLOSED: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-rose-50 text-rose-800",
};

const priorityClass: Record<EnquiryPriorityValue, string> = {
  LOW: "border-slate-200 text-slate-600",
  NORMAL: "border-slate-300 text-slate-700",
  HIGH: "border-orange-300 text-orange-800",
  URGENT: "border-red-300 bg-red-50 text-red-800",
};

export function EnquiryStatusBadge({ status }: Readonly<{ status: EnquiryStatusValue }>) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${statusClass[status]}`}
    >
      {enquiryStatusLabels[status]}
    </span>
  );
}

export function EnquiryPriorityBadge({ priority }: Readonly<{ priority: EnquiryPriorityValue }>) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${priorityClass[priority]}`}
    >
      {enquiryPriorityLabels[priority]}
    </span>
  );
}
