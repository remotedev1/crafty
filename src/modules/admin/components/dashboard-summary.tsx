import type { ReactNode } from "react";

import { CategoryIcon, InventoryIcon, ProductIcon, SalesIcon } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { formatCurrency } from "@/lib/format";
import { getCategoryCounts } from "@/modules/categories/repository";
import { getInventorySummary } from "@/modules/inventory/repository";
import { getProductCounts } from "@/modules/products/repository";
import { getSalesSummary } from "@/modules/sales/repository";

export function DashboardStatSkeleton({ label }: Readonly<{ label: string }>) {
  return (
    <article
      className="rounded-3xl border bg-surface p-5 shadow-card"
      aria-busy="true"
      aria-label={`Loading ${label}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-muted-foreground">{label}</p>
          <div className="mt-3 h-9 w-24 animate-pulse rounded-lg bg-surface-muted" />
        </div>
        <div className="size-11 animate-pulse rounded-2xl bg-primary-soft" />
      </div>
      <div className="mt-4 h-4 w-4/5 animate-pulse rounded bg-surface-muted" />
    </article>
  );
}

export function RestrictedDashboardStat({
  label,
  detail,
  icon,
}: Readonly<{
  label: string;
  detail: string;
  icon: ReactNode;
}>) {
  return <StatCard label={label} value="Restricted" detail={detail} icon={icon} />;
}

export async function ProductSummaryCard() {
  const productCounts = await getProductCounts();

  return (
    <StatCard
      label="Products"
      value={String(productCounts.total)}
      detail={`${productCounts.published} published · ${productCounts.draft} drafts`}
      icon={<ProductIcon />}
    />
  );
}

export async function CategorySummaryCard() {
  const categoryCounts = await getCategoryCounts();

  return (
    <StatCard
      label="Categories"
      value={String(categoryCounts.total)}
      detail={`${categoryCounts.active} active · ${categoryCounts.featured} featured`}
      icon={<CategoryIcon />}
    />
  );
}

export async function InventorySummaryCard() {
  const inventorySummary = await getInventorySummary();

  return (
    <StatCard
      label="Inventory"
      value={String(inventorySummary.available)}
      detail={`${inventorySummary.low} low · ${inventorySummary.out} out of stock`}
      icon={<InventoryIcon />}
    />
  );
}

export async function SalesSummaryCard() {
  const salesSummary = await getSalesSummary();

  return (
    <StatCard
      label="Sales revenue"
      value={formatCurrency(salesSummary.revenueInPaise / 100)}
      detail={`${salesSummary.completed} completed · ${salesSummary.reserved} reserved`}
      icon={<SalesIcon />}
    />
  );
}
