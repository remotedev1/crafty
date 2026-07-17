import { productStatusLabels, type ProductStatusValue } from "@/modules/products/constants";

const styles: Readonly<Record<ProductStatusValue, string>> = {
  DRAFT: "bg-warning-soft text-warning",
  SCHEDULED: "bg-primary-soft text-primary",
  PUBLISHED: "bg-success-soft text-success",
  HIDDEN: "bg-surface-muted text-muted-foreground",
  ARCHIVED: "bg-danger-soft text-danger",
};

export function ProductStatusBadge({ status }: Readonly<{ status: ProductStatusValue }>) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-[0.68rem] font-bold ${styles[status]}`}>
      {productStatusLabels[status]}
    </span>
  );
}
