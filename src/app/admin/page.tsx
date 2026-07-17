import Link from "next/link";

import {
  ArrowUpRightIcon,
  AuditIcon,
  CategoryIcon,
  CheckIcon,
  InventoryIcon,
  ProductIcon,
  ReportIcon,
  SalesIcon,
  UsersIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { getCategoryCounts } from "@/modules/categories/repository";
import { getProductCounts } from "@/modules/products/repository";
import { getInventorySummary } from "@/modules/inventory/repository";
import { getSalesSummary } from "@/modules/sales/repository";

const readiness = [
  ["Authentication", "Complete", "Secure sessions, recovery, verification"],
  ["Authorization", "Complete", "Roles and server-side permission checks"],
  ["Catalog master data", "Complete", "Nested categories and reusable classifications"],
  ["Product information", "Complete", "Variants, media, publishing, and SEO controls"],
  ["Inventory ledger", "Complete", "Single-location balances, movements, and reorder alerts"],
  ["Sales operations", "Complete", "Reservations, completion, returns, and sales reporting"],
  ["Customer catalog", "Next", "Public discovery, wishlist, search, and product pages"],
] as const;

const quickActions = [
  ["Manage products", "/admin/products", ProductIcon],
  ["Manage categories", "/admin/categories", CategoryIcon],
  ["Review inventory", "/admin/inventory", InventoryIcon],
  ["Manage sales", "/admin/sales", SalesIcon],
  ["Open reports", "/admin/reports", ReportIcon],
] as const;

export default async function AdminPage() {
  const access = await requirePermission(PERMISSIONS.adminAccess, "/admin");
  const canReadProducts = hasPermission(access, PERMISSIONS.productsRead);
  const canReadCategories = hasPermission(access, PERMISSIONS.categoriesRead);
  const canReadInventory = hasPermission(access, PERMISSIONS.inventoryRead);
  const canReadSales = hasPermission(access, PERMISSIONS.salesRead);
  const [productCounts, categoryCounts, inventorySummary, salesSummary] = await Promise.all([
    canReadProducts ? getProductCounts() : null,
    canReadCategories ? getCategoryCounts() : null,
    canReadInventory ? getInventorySummary() : null,
    canReadSales ? getSalesSummary() : null,
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Milestone 4B"
        title={`Welcome back, ${access.user.name.split(" ")[0] ?? access.user.name}`}
        description="Crafty now includes transactional sales, stock reservations, completion, cancellations, returns, and a database-backed sales report alongside the inventory ledger."
        action={<Badge tone="success">Sales and stock synchronized</Badge>}
      />

      <section aria-label="Dashboard summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Products"
          value={productCounts ? String(productCounts.total) : "Restricted"}
          detail={
            productCounts
              ? `${productCounts.published} published · ${productCounts.draft} drafts`
              : "Your role cannot view product totals."
          }
          icon={<ProductIcon />}
        />
        <StatCard
          label="Categories"
          value={categoryCounts ? String(categoryCounts.total) : "Restricted"}
          detail={
            categoryCounts
              ? `${categoryCounts.active} active · ${categoryCounts.featured} featured`
              : "Your role cannot view category totals."
          }
          icon={<CategoryIcon />}
        />
        <StatCard
          label="Inventory"
          value={inventorySummary ? String(inventorySummary.available) : "Restricted"}
          detail={
            inventorySummary
              ? `${inventorySummary.low} low · ${inventorySummary.out} out of stock`
              : "Your role cannot view inventory totals."
          }
          icon={<InventoryIcon />}
        />
        <StatCard
          label="Sales revenue"
          value={salesSummary ? formatCurrency(salesSummary.revenueInPaise / 100) : "Restricted"}
          detail={
            salesSummary
              ? `${salesSummary.completed} completed · ${salesSummary.reserved} reserved`
              : "Your role cannot view sales totals."
          }
          icon={<SalesIcon />}
        />
        <StatCard
          label="Staff access"
          value={String(access.user.roles.length)}
          detail={`${access.user.permissions.length} effective permissions assigned.`}
          icon={<UsersIcon />}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <article className="rounded-3xl border bg-surface p-6 shadow-card sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                Release readiness
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold">Platform status</h2>
            </div>
            <AuditIcon className="text-muted-foreground" />
          </div>

          <div className="mt-6 divide-y">
            {readiness.map(([title, status, detail]) => (
              <div key={title} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                <span className="grid size-9 place-items-center rounded-xl bg-success-soft text-success">
                  <CheckIcon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
                </div>
                <Badge tone={status === "Complete" ? "success" : "warning"}>{status}</Badge>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-3xl border bg-surface p-6 shadow-card sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Quick access</p>
          <h2 className="mt-2 font-display text-2xl font-semibold">Administration modules</h2>
          <div className="mt-5 grid gap-2">
            {quickActions.map(([title, href, Icon]) => (
              <Link
                key={href}
                href={href}
                className="group flex items-center gap-3 rounded-2xl border px-4 py-3 hover:bg-surface-muted"
              >
                <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-4" />
                </span>
                <span className="flex-1 text-sm font-bold">{title}</span>
                <ArrowUpRightIcon className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
