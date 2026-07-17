import { Badge } from "@/components/ui/badge";
import { saleStatusLabels, type SaleStatusValue } from "@/modules/sales/constants";

export function SaleStatusBadge({ status }: Readonly<{ status: SaleStatusValue }>) {
  const tone =
    status === "COMPLETED"
      ? "success"
      : status === "RESERVED"
        ? "warning"
        : status === "CANCELLED"
          ? "danger"
          : status === "RETURNED" || status === "PARTIALLY_RETURNED"
            ? "neutral"
            : "primary";
  return <Badge tone={tone}>{saleStatusLabels[status]}</Badge>;
}
