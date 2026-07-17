import Link from "next/link";

import { InventoryIcon, ReportIcon, ReviewIcon, SalesIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

const reports = [
  {
    title: "Storefront analytics",
    description:
      "First-party audience, traffic sources, search demand, conversion signals, product performance, and Core Web Vitals.",
    href: "/admin/reports/analytics",
    icon: ReportIcon,
  },
  {
    title: "Sales report",
    description:
      "Completed sales, units, gross revenue, refunds, net revenue, daily performance, and top products.",
    href: "/admin/reports/sales",
    icon: SalesIcon,
  },
  {
    title: "Inventory ageing",
    description:
      "Stock value by time since movement, no-history inventory, and the variants tying up working capital.",
    href: "/admin/reports/inventory-aging",
    icon: InventoryIcon,
  },
  {
    title: "Wishlist analytics",
    description: "Customer intent, shared lists, average list size, and most-wishlisted products.",
    href: "/admin/reports/wishlists",
    icon: ReportIcon,
  },
  {
    title: "Review analytics",
    description:
      "Approved ratings, verified purchases, moderation workload, and most-reviewed products.",
    href: "/admin/reports/reviews",
    icon: ReviewIcon,
  },
] as const;

export default async function ReportsPage() {
  await requirePermission(PERMISSIONS.reportsRead, "/admin/reports");
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operational intelligence"
        title="Reports"
        description="Combine storefront behaviour with sales, stock, wishlist, and customer-sentiment data for production decisions."
      />
      <section className="grid gap-5 lg:grid-cols-2">
        {reports.map(({ title, description, href, icon: Icon }) => (
          <article key={title} className="rounded-3xl border bg-surface p-6 shadow-card">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
              <Icon />
            </span>
            <h2 className="mt-5 font-display text-2xl font-semibold">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            <Link
              href={href}
              className="mt-5 inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
            >
              Open report
            </Link>
          </article>
        ))}
      </section>
    </div>
  );
}
