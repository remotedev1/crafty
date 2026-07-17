import { Badge } from "@/components/ui/badge";
import { categoryStatusLabels, type CategoryStatusValue } from "@/modules/categories/constants";

const tones = {
  ACTIVE: "success",
  DRAFT: "warning",
  HIDDEN: "neutral",
  ARCHIVED: "danger",
} as const;

export function CategoryStatusBadge({ status }: Readonly<{ status: CategoryStatusValue }>) {
  return <Badge tone={tones[status]}>{categoryStatusLabels[status]}</Badge>;
}
