import { cn } from "@/lib/cn";
import { masterDataStatusLabels, type MasterDataStatus } from "@/modules/master-data/constants";

export function MasterDataStatusBadge({ status }: Readonly<{ status: MasterDataStatus }>) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[0.68rem] font-bold",
        status === "ACTIVE" && "bg-success-soft text-success",
        status === "DRAFT" && "bg-warning-soft text-warning",
        status === "HIDDEN" && "bg-surface-muted text-muted-foreground",
        status === "ARCHIVED" && "bg-danger-soft text-danger",
      )}
    >
      {masterDataStatusLabels[status]}
    </span>
  );
}
