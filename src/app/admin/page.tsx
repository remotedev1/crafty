import Link from "next/link";
import { Suspense } from "react";

import {
  ArrowUpRightIcon,
  CategoryIcon,
  CheckIcon,
  CollectionIcon,
  EnquiryIcon,
  InventoryIcon,
  ProductIcon,
  ReportIcon,
  SalesIcon,
  UsersIcon,
} from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS, type PermissionKey } from "@/modules/auth/permissions";
import {
  CategorySummaryCard,
  DashboardStatSkeleton,
  InventorySummaryCard,
  ProductSummaryCard,
  RestrictedDashboardStat,
  SalesSummaryCard,
} from "@/modules/admin/components/dashboard-summary";
import { getInventorySummary } from "@/modules/inventory/repository";
import { getProductCounts } from "@/modules/products/repository";
import { getSalesSummary } from "@/modules/sales/repository";

const shortcuts = [
  { label: "Jewellery catalogue", description: "Create, edit and publish new pieces", href: "/admin/products", permission: PERMISSIONS.productsRead, icon: ProductIcon, number: "01" },
  { label: "Online orders", description: "Payments, packing and fulfilment", href: "/admin/orders", permission: PERMISSIONS.ordersRead, icon: SalesIcon, number: "02" },
  { label: "Stockroom", description: "Balances, movements and low stock", href: "/admin/inventory", permission: PERMISSIONS.inventoryRead, icon: InventoryIcon, number: "03" },
  { label: "Stock In", description: "Receive new jewellery deliveries in one receipt", href: "/admin/inventory/stock-in", permission: PERMISSIONS.inventoryManage, icon: InventoryIcon, number: "07" },
  { label: "Customer enquiries", description: "Requests, messages and custom work", href: "/admin/enquiries", permission: PERMISSIONS.enquiriesRead, icon: EnquiryIcon, number: "04" },
  { label: "Collections", description: "Curate the storefront experience", href: "/admin/collections", permission: PERMISSIONS.collectionsRead, icon: CollectionIcon, number: "05" },
  { label: "Reporting", description: "Follow performance and revenue", href: "/admin/reports", permission: PERMISSIONS.reportsRead, icon: ReportIcon, number: "06" },
] as const;

async function DashboardAttention({ inventory, products, sales }: Readonly<{ inventory: boolean; products: boolean; sales: boolean }>) {
  const [stock, catalogue, salesSummary] = await Promise.all([
    inventory ? getInventorySummary() : Promise.resolve(null),
    products ? getProductCounts() : Promise.resolve(null),
    sales ? getSalesSummary() : Promise.resolve(null),
  ]);
  const signals = [
    ...(stock ? [{ key: "stock", label: "Low stock alerts", detail: `${stock.low} low-stock items and ${stock.out} out of stock`, value: stock.low + stock.out, href: "/admin/inventory", icon: InventoryIcon }] : []),
    ...(catalogue ? [{ key: "products", label: "Draft pieces", detail: `${catalogue.draft} drafts still to publish`, value: catalogue.draft, href: "/admin/products?status=DRAFT", icon: ProductIcon }] : []),
    ...(salesSummary ? [{ key: "sales", label: "Reserved sales", detail: `${salesSummary.reserved} reservations to follow up`, value: salesSummary.reserved, href: "/admin/sales", icon: SalesIcon }] : []),
  ];

  return (
    <div className="space-y-2.5">
      {signals.length ? signals.map(({ key, label, detail, value, href, icon: Icon }) => (
        <Link key={key} href={href} className="admin-attention-item group flex items-center gap-3 rounded-2xl border p-3.5 transition-colors hover:bg-surface-muted">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${value ? "bg-warning-soft text-warning" : "bg-success-soft text-success"}`}><Icon className="size-[1.1rem]" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span></span>
          {value ? <span className="rounded-lg bg-warning-soft px-2.5 py-1 text-sm font-bold text-warning">{value}</span> : <CheckIcon className="text-success" />}
        </Link>
      )) : (
        <p className="rounded-2xl border bg-surface-muted p-5 text-sm text-muted-foreground">Operational insights will appear here when you have access to catalogue, inventory or sales.</p>
      )}
    </div>
  );
}

export default async function AdminPage() {
  const access = await requirePermission(PERMISSIONS.adminAccess, "/admin");
  const allowed = (permission: PermissionKey) => hasPermission(access, permission);
  const canReadProducts = hasPermission(access, PERMISSIONS.productsRead);
  const canReadCategories = hasPermission(access, PERMISSIONS.categoriesRead);
  const canReadInventory = hasPermission(access, PERMISSIONS.inventoryRead);
  const canReadSales = hasPermission(access, PERMISSIONS.salesRead);
  const availableShortcuts = shortcuts.filter((item) => allowed(item.permission));
  const today = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date());
  const firstName = access.user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="admin-studio-dashboard space-y-8 sm:space-y-10">
      <section className="admin-dashboard-hero relative isolate overflow-hidden rounded-[1.75rem]" aria-labelledby="admin-dashboard-title">
        <div className="admin-dashboard-hero-art absolute inset-y-0 right-0 w-[58%]" aria-hidden="true" />
        <div className="relative z-10 max-w-2xl px-6 py-9 sm:px-9 sm:py-12 lg:py-14">
          <div className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.24em] text-[#edc6a5]"><span className="size-1.5 rounded-full bg-[#f2cca6]" />Crafty · Studio overview</div>
          <h1 id="admin-dashboard-title" className="mt-5 font-display text-[clamp(2.35rem,4vw,4.1rem)] font-medium leading-[1.07] tracking-[-0.035em] text-white">Hello, {firstName}.<br /><span className="italic text-[#f2d3bc]">Here’s your studio today.</span></h1>
          <p className="mt-4 max-w-lg text-[0.94rem] leading-7 text-white/75">A clearer view of your jewellery business — everything from new designs to orders, stock and customer care in one place.</p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            {allowed(PERMISSIONS.productsManage) ? (
              <Link href="/admin/products/new" className="admin-hero-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold">Add a new piece <ArrowUpRightIcon className="size-4" /></Link>
            ) : allowed(PERMISSIONS.productsRead) ? (
              <Link href="/admin/products" className="admin-hero-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold">Browse catalogue <ArrowUpRightIcon className="size-4" /></Link>
            ) : null}
            <Link href="/" target="_blank" rel="noopener noreferrer" className="admin-hero-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold">Visit storefront ↗</Link>
          </div>
        </div>
        <span className="absolute bottom-5 right-6 hidden text-[0.68rem] font-medium tracking-[0.11em] text-white/70 sm:block">{today}</span>
      </section>

      <section aria-labelledby="admin-performance-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div><p className="admin-section-kicker">01 / THE NUMBERS</p><h2 id="admin-performance-title" className="mt-1 font-display text-[1.85rem] font-semibold tracking-tight">Business at a glance</h2><p className="mt-1 text-sm text-muted-foreground">Live figures from your catalogue, stockroom and sales.</p></div>
          {allowed(PERMISSIONS.reportsRead) ? <Link href="/admin/reports" className="admin-section-link">Explore reports <ArrowUpRightIcon className="size-4" /></Link> : null}
        </div>
        <div className="admin-dashboard-stats grid gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
          {canReadProducts ? <Suspense fallback={<DashboardStatSkeleton label="Products" />}><ProductSummaryCard /></Suspense> : <RestrictedDashboardStat label="Products" detail="Your role cannot view product totals." icon={<ProductIcon />} />}
          {canReadCategories ? <Suspense fallback={<DashboardStatSkeleton label="Categories" />}><CategorySummaryCard /></Suspense> : <RestrictedDashboardStat label="Categories" detail="Your role cannot view category totals." icon={<CategoryIcon />} />}
          {canReadInventory ? <Suspense fallback={<DashboardStatSkeleton label="Inventory" />}><InventorySummaryCard /></Suspense> : <RestrictedDashboardStat label="Inventory" detail="Your role cannot view inventory totals." icon={<InventoryIcon />} />}
          {canReadSales ? <Suspense fallback={<DashboardStatSkeleton label="Sales revenue" />}><SalesSummaryCard /></Suspense> : <RestrictedDashboardStat label="Sales revenue" detail="Your role cannot view sales totals." icon={<SalesIcon />} />}
          <StatCard label="Your access" value={String(access.user.roles.length)} detail={`${access.user.permissions.length} permissions across your assigned roles`} icon={<UsersIcon />} />
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.95fr]" aria-label="Daily operations">
        <div className="admin-dashboard-panel rounded-[1.5rem] border bg-surface p-5 sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4"><div><p className="admin-section-kicker">02 / YOUR WORKSPACE</p><h2 className="mt-1 font-display text-[1.75rem] font-semibold">Manage your studio</h2><p className="mt-1 text-sm text-muted-foreground">The essentials, always close at hand.</p></div><span className="admin-panel-decor" aria-hidden="true">✧</span></div>
          {availableShortcuts.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {availableShortcuts.map(({ label, description, href, icon: Icon, number }) => (
                <Link href={href} key={href} className="admin-dashboard-shortcut group relative flex min-h-[8.5rem] flex-col justify-between rounded-2xl border px-4 py-4">
                  <div className="flex items-start justify-between gap-3"><span className="admin-shortcut-icon grid size-10 place-items-center rounded-xl"><Icon className="size-5" /></span><span className="font-display text-lg text-muted-foreground/50">{number}</span></div>
                  <div className="mt-4 flex items-end gap-2"><div className="min-w-0 flex-1"><h3 className="text-sm font-bold">{label}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div><ArrowUpRightIcon className="size-4 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div>
                </Link>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">More tools will appear as permissions are assigned to your role.</p>}
        </div>
        <div className="space-y-5">
          <article className="admin-dashboard-panel rounded-[1.5rem] border bg-surface p-5 sm:p-7">
            <div className="flex items-center justify-between"><p className="admin-section-kicker">03 / TO FOLLOW UP</p><span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary"><InventoryIcon className="size-4" /></span></div>
            <h2 className="mt-1 font-display text-[1.65rem] font-semibold">Needs attention</h2>
            <p className="mb-5 mt-1 text-sm text-muted-foreground">Helpful signals based on your current records.</p>
            <Suspense fallback={<div className="space-y-3" aria-busy="true"><div className="h-20 animate-pulse rounded-xl bg-surface-muted" /><div className="h-20 animate-pulse rounded-xl bg-surface-muted" /></div>}>
              <DashboardAttention inventory={canReadInventory} products={canReadProducts} sales={canReadSales} />
            </Suspense>
          </article>
          <article className="admin-dashboard-tip relative overflow-hidden rounded-[1.5rem] p-6 sm:p-7">
            <span className="font-display text-3xl text-[#dfb789]" aria-hidden="true">✦</span>
            <h2 className="mt-3 font-display text-2xl font-semibold text-white">A little less searching.<br /><em className="text-[#f1cdb1]">A lot more creating.</em></h2>
            <p className="mt-3 text-sm leading-6 text-white/75">Use the search in the top bar or press Ctrl + K to jump to any tool. Product names and SKUs can take you straight to the catalogue.</p>
            <span className="mt-5 inline-flex rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white">Ctrl + K · Quick search</span>
          </article>
        </div>
      </section>
    </div>
  );
}
