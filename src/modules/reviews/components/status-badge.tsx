import { Badge } from "@/components/ui/badge";
import { reviewStatusLabels, type ReviewStatusValue } from "@/modules/reviews/constants";

const tones: Record<ReviewStatusValue, "neutral" | "success" | "warning" | "danger"> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  HIDDEN: "neutral",
};

export function ReviewStatusBadge({ status }: Readonly<{ status: ReviewStatusValue }>) {
  return <Badge tone={tones[status]}>{reviewStatusLabels[status]}</Badge>;
}
