import {
  productImportStatusLabels,
  type ProductImportStatusValue,
} from "@/modules/imports/constants";

export function ImportStatusBadge({ status }: Readonly<{ status: ProductImportStatusValue }>) {
  const className =
    status === "COMPLETED"
      ? "bg-success-soft text-success"
      : status === "INVALID" || status === "FAILED"
        ? "bg-danger-soft text-danger"
        : status === "VALIDATED"
          ? "bg-primary-soft text-primary"
          : "bg-surface-muted text-muted-foreground";
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>
      {productImportStatusLabels[status]}
    </span>
  );
}
